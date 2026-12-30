import {
  FactRetriever,
  techInsightsFactRetrieversExtensionPoint,
} from '@backstage-community/plugin-tech-insights-node';
import {
  coreServices,
  createBackendModule,
} from '@backstage/backend-plugin-api';
import {
  DefaultGithubCredentialsProvider,
  ScmIntegrations,
} from '@backstage/integration';
import { Get, pages, Repo, toName } from './repositories';

type Folder = { name: string; type: string }[];

export interface RepositoryFiles {
  root: Folder;
  github: Folder;
  docs: Folder;
}

const has = (folder: Folder, file: RegExp) =>
  folder.some(({ name, type }) => type === 'file' && file.test(name));

/** In the places where GitHub looks for them. */
export const toFacts = ({ root, github, docs }: RepositoryFiles) => ({
  hasLicense: has(root, /^(licen[cs]e|copying|unlicense)([.-]|$)/i),
  hasCodeowners: [github, root, docs].some(f => has(f, /^CODEOWNERS$/)),
  hasDependabot: has(github, /^dependabot\.ya?ml$/),
});

/**
 * The files of the organization's public repositories that can still be changed, by the repository's name.
 *
 * With REST, as the README card does: the App is installed on selected repositories only, and there its token reads
 * the other public ones too. `get` answers undefined for what is not there; any other failure stops the whole read,
 * so that the last results stay rather than files seem to be missing.
 */
export async function readFiles(
  get: Get,
  org: string,
): Promise<Map<string, RepositoryFiles>> {
  const repos: Repo[] = await pages(get, `/orgs/${org}/repos?type=public`);
  const found = new Map<string, RepositoryFiles>();
  for (const { name, full_name: repo, archived } of repos) {
    if (archived) continue;
    const root: Folder = (await get(`/repos/${repo}/contents/`)) ?? [];
    const open = async (folder: string): Promise<Folder> =>
      root.some(entry => entry.type === 'dir' && entry.name === folder)
        ? (await get(`/repos/${repo}/contents/${folder}`)) ?? []
        : [];
    found.set(name, {
      root,
      github: await open('.github'),
      docs: await open('docs'),
    });
  }
  return found;
}

/** What the checks in app-config.yaml (techInsights) go by. */
export default createBackendModule({
  pluginId: 'tech-insights',
  moduleId: 'caldova-repository-files',
  register({ registerInit }) {
    registerInit({
      deps: {
        config: coreServices.rootConfig,
        retrievers: techInsightsFactRetrieversExtensionPoint,
      },
      async init({ config, retrievers }) {
        const org = config.getString('organization.name');
        const credentials = DefaultGithubCredentialsProvider.fromIntegrations(
          ScmIntegrations.fromConfig(config),
        );
        const get: Get = async path => {
          const { headers } = await credentials.getCredentials({
            url: `https://github.com/${org}`,
          });
          const reply = await fetch(`https://api.github.com${path}`, {
            headers: { ...headers, accept: 'application/vnd.github+json' },
            signal: AbortSignal.timeout(20_000),
          });
          if (reply.status === 404) return undefined;
          if (!reply.ok) {
            throw new Error(`GitHub answered ${reply.status} for ${path}`);
          }
          return reply.json();
        };
        const repositoryFiles: FactRetriever = {
          id: 'repositoryFiles',
          version: '1.0.0',
          entityFilter: [{ kind: 'component' }],
          schema: {
            hasLicense: { type: 'boolean', description: 'Has a license' },
            hasCodeowners: { type: 'boolean', description: 'Has code owners' },
            hasDependabot: {
              type: 'boolean',
              description: 'Has a Dependabot configuration',
            },
          },
          handler: async () =>
            Array.from(await readFiles(get, org), ([name, files]) => ({
              entity: {
                namespace: 'default',
                kind: 'component',
                name: toName(name),
              },
              facts: toFacts(files),
            })),
        };
        retrievers.addFactRetrievers({ repositoryFiles });
      },
    });
  },
});
