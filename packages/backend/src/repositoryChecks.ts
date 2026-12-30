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
import { toName } from './repositories';

type Folder = { entries?: { name: string; type: string }[] } | null;

export interface RepositoryFiles {
  name: string;
  isArchived: boolean;
  root: Folder;
  github: Folder;
  docs: Folder;
}

const QUERY = `query($org:String!,$after:String){organization(login:$org){repositories(first:50,after:$after,privacy:PUBLIC){
  pageInfo{hasNextPage endCursor}
  nodes{name isArchived root:object(expression:"HEAD:"){...files} github:object(expression:"HEAD:.github"){...files} docs:object(expression:"HEAD:docs"){...files}}
}}} fragment files on Tree{entries{name type}}`;

const has = (folder: Folder, file: RegExp) =>
  Boolean(
    folder?.entries?.some(
      ({ name, type }) => type === 'blob' && file.test(name),
    ),
  );

/** In the places where GitHub looks for them. */
export const toFacts = ({ root, github, docs }: RepositoryFiles) => ({
  hasLicense: has(root, /^(licen[cs]e|copying|unlicense)([.-]|$)/i),
  hasCodeowners: [github, root, docs].some(f => has(f, /^CODEOWNERS$/)),
  hasDependabot: has(github, /^dependabot\.ya?ml$/),
});

export type Ask = (query: string, variables: object) => Promise<any>;

/** The organization's repositories that can still be changed. */
export async function readFiles(
  ask: Ask,
  org: string,
): Promise<RepositoryFiles[]> {
  const all: RepositoryFiles[] = [];
  let after: string | null = null;
  do {
    const reply: any = await ask(QUERY, { org, after });
    const page = reply.data?.organization?.repositories;
    // Half an answer would say that files are missing. Without one, the last results stay.
    if (reply.errors?.length || !page) {
      throw new Error(reply.errors?.[0]?.message ?? 'no data in the answer');
    }
    all.push(...page.nodes);
    after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (after);
  return all.filter(repository => !repository.isArchived);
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
        const ask: Ask = async (query, variables) => {
          const { headers } = await credentials.getCredentials({
            url: `https://github.com/${org}`,
          });
          const reply = await fetch('https://api.github.com/graphql', {
            method: 'POST',
            body: JSON.stringify({ query, variables }),
            headers: { ...headers, accept: 'application/vnd.github+json' },
            signal: AbortSignal.timeout(20_000),
          });
          if (!reply.ok) throw new Error(`GitHub answered ${reply.status}`);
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
            (await readFiles(ask, org)).map(repository => ({
              entity: {
                namespace: 'default',
                kind: 'component',
                name: toName(repository.name),
              },
              facts: toFacts(repository),
            })),
        };
        retrievers.addFactRetrievers({ repositoryFiles });
      },
    });
  },
});
