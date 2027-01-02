import {
  coreServices,
  createBackendModule,
} from '@backstage/backend-plugin-api';
import type { Entity } from '@backstage/catalog-model';
import {
  DefaultGithubCredentialsProvider,
  ScmIntegrations,
} from '@backstage/integration';
import {
  catalogProcessingExtensionPoint,
  EntityProvider,
  EntityProviderConnection,
} from '@backstage/plugin-catalog-node';

/** Marks repositories the portal created, so that those in personal accounts can be found too. */
export const PORTAL_TOPIC = 'caldova-portal';
/** On an organization repository: its template.yaml is a template of the portal. */
export const TEMPLATE_TOPIC = 'backstage-template';
/** On what is from elsewhere: which of the lists in portal.references. The portal shows those apart, by this. */
const SOURCE = 'portal.caldova-kr/source';
/** from-<template>: which template a repository was made with. */
const FROM_TOPIC = /^from-([a-z0-9][a-z0-9-]*)$/;
const TAG = /^[a-z0-9+#]+(-[a-z0-9+#]+)*$/;

export interface Repo {
  node_id?: string;
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  homepage: string | null;
  has_pages: boolean;
  is_template?: boolean;
  archived: boolean;
  private?: boolean;
  topics?: string[];
  created_at: string;
  pushed_at?: string;
  /** GitHub counts pull requests as issues here. */
  open_issues_count?: number;
  default_branch: string;
  owner: { login: string };
}

const homepageOf = (repo: Repo) =>
  repo.homepage &&
  /^https:\/\//.test(repo.homepage) &&
  URL.canParse(repo.homepage)
    ? repo.homepage
    : undefined;

/** GitHub Pages of another repository: a page about this one, such as the guide a sample belongs to. */
function isElsewhere(homepage: string, repo: Repo): boolean {
  const { hostname, pathname } = new URL(homepage);
  if (!hostname.endsWith('.github.io')) return false;
  if (hostname !== `${repo.owner.login.toLowerCase()}.github.io`) return true;
  const name = repo.name.toLowerCase();
  return name !== hostname && name !== pathname.split('/')[1].toLowerCase();
}

function siteOf(repo: Repo): string | undefined {
  const homepage = homepageOf(repo);
  if (homepage && !isElsewhere(homepage, repo)) return homepage;
  return repo.has_pages
    ? `https://${repo.owner.login.toLowerCase()}.github.io/${repo.name}/`
    : undefined;
}

/** A link's title, which the catalog has only once for every language. */
const addressOf = (url: string) =>
  url.replace(/^https:\/\//, '').replace(/\/$/, '');

/** What GitHub does not tell about a repository; from portal.components in the config. */
export type Extras = Record<
  string,
  { title?: string; providesApis?: string[] }
>;

/** The name of the entity for a repository: names of entities allow less. */
export const toName = (repository: string) =>
  repository
    .replace(/^[^A-Za-z0-9]+/, '')
    .slice(0, 63)
    .replace(/[^A-Za-z0-9]+$/, '');

export function toComponent(
  repo: Repo,
  org: string,
  extras: Extras = {},
  image?: string,
): Entity {
  const inOrg = repo.owner.login.toLowerCase() === org.toLowerCase();
  const site = siteOf(repo);
  const homepage = homepageOf(repo);
  const name = toName(inOrg ? repo.name : `${repo.owner.login}.${repo.name}`);
  const template = repo.topics?.map(t => FROM_TOPIC.exec(t)?.[1]).find(Boolean);
  const extra = inOrg ? extras[repo.name] : undefined;
  let type = 'repository';
  if (repo.is_template || (inOrg && repo.topics?.includes(TEMPLATE_TOPIC)))
    type = 'template-repository';
  else if (site) type = 'website';
  return {
    apiVersion: 'backstage.io/v1alpha1',
    kind: 'Component',
    metadata: {
      name,
      title: extra?.title ?? (inOrg ? repo.name : repo.full_name),
      description: repo.description ?? undefined,
      tags: (repo.topics ?? []).filter(t => TAG.test(t)),
      annotations: {
        'backstage.io/managed-by-location': `url:${repo.html_url}`,
        'backstage.io/managed-by-origin-location': `url:${repo.html_url}`,
        'backstage.io/source-location': `url:${repo.html_url}/tree/${repo.default_branch}/`,
        'github.com/project-slug': repo.full_name,
        'portal.caldova-kr/created-at': repo.created_at,
        'portal.caldova-kr/pushed-at': repo.pushed_at ?? repo.created_at,
        'portal.caldova-kr/open-issues': String(repo.open_issues_count ?? 0),
        ...(site && { 'portal.caldova-kr/site': site }),
        ...(image && { 'portal.caldova-kr/image': image }),
      },
      links: [
        ...(site ? [{ url: site, title: addressOf(site), icon: 'web' }] : []),
        ...(homepage && homepage !== site
          ? [{ url: homepage, title: addressOf(homepage), icon: 'docs' }]
          : []),
        { url: repo.html_url, title: 'GitHub', icon: 'github' },
        { url: `${repo.html_url}/actions`, title: 'GitHub Actions' },
      ],
    },
    spec: {
      type,
      lifecycle: repo.archived ? 'deprecated' : 'production',
      owner: inOrg
        ? `group:default/${org}`
        : `user:default/${repo.owner.login}`,
      ...(template && { scaffoldedFrom: `template:default/${template}` }),
      ...(extra?.providesApis && { providesApis: extra.providesApis }),
    },
  };
}

/**
 * Points the catalog at a repository's template.yaml. Only for the organization's repositories: a template runs with
 * the portal's GitHub App, so whoever can write one must be a member already.
 */
export function toTemplateLocation(repo: Repo): Entity {
  const location = `url:${repo.html_url}`;
  return {
    apiVersion: 'backstage.io/v1alpha1',
    kind: 'Location',
    metadata: {
      name: `template-${repo.name}`.slice(0, 63).replace(/[^A-Za-z0-9]+$/, ''),
      annotations: {
        'backstage.io/managed-by-location': location,
        'backstage.io/managed-by-origin-location': location,
      },
    },
    spec: {
      type: 'url',
      target: `${repo.html_url}/blob/${repo.default_branch}/template.yaml`,
    },
  };
}

export function toGroup(
  org: string,
  members: string[],
  source?: string,
): Entity {
  const location = `url:https://github.com/${org}`;
  return {
    apiVersion: 'backstage.io/v1alpha1',
    kind: 'Group',
    metadata: {
      name: org,
      annotations: {
        'backstage.io/managed-by-location': location,
        'backstage.io/managed-by-origin-location': location,
        ...(source && { [SOURCE]: source }),
      },
    },
    spec: { type: 'organization', children: [], members },
  };
}

/** A repository of someone else worth finding here. */
export interface Reference {
  /** owner/name on GitHub */
  repository: string;
  /** Pages that belong to it and that GitHub does not tell about, such as a roadmap. */
  links?: { url: string; title: string }[];
}

/** From portal.references in the config: lists by where they come from, such as microsoft. */
export type References = Record<string, Reference[]>;

/**
 * Without github.com/project-slug: what goes by that reads GitHub with the visitor's own sign-in, and organizations
 * with single sign-on refuse it even for public repositories.
 */
export function toReference(
  repo: Repo,
  source: string,
  { links = [] }: Pick<Reference, 'links'> = {},
  image?: string,
): Entity {
  const location = `url:${repo.html_url}`;
  const homepage = homepageOf(repo);
  return {
    apiVersion: 'backstage.io/v1alpha1',
    kind: 'Component',
    metadata: {
      name: toName(`${repo.owner.login}.${repo.name}`),
      title: repo.full_name,
      description: repo.description ?? undefined,
      tags: (repo.topics ?? []).filter(t => TAG.test(t)),
      annotations: {
        'backstage.io/managed-by-location': location,
        'backstage.io/managed-by-origin-location': location,
        'backstage.io/source-location': `${location}/tree/${repo.default_branch}/`,
        [SOURCE]: source,
        'portal.caldova-kr/created-at': repo.created_at,
        'portal.caldova-kr/pushed-at': repo.pushed_at ?? repo.created_at,
        ...(image && { 'portal.caldova-kr/image': image }),
      },
      links: [
        ...links,
        ...(homepage
          ? [{ url: homepage, title: addressOf(homepage), icon: 'docs' }]
          : []),
        { url: repo.html_url, title: 'GitHub', icon: 'github' },
      ],
    },
    spec: {
      type: source,
      lifecycle: repo.archived ? 'deprecated' : 'production',
      owner: `group:default/${repo.owner.login}`,
    },
  };
}

export type Get = (path: string) => Promise<any>;

/** Social preview images set on GitHub, by the repository's node id. Only GraphQL tells whether one was set. */
export type ReadImages = (ids: string[]) => Promise<Map<string, string>>;

export function toImages(reply: any): Map<string, string> {
  if (!reply.data?.nodes) {
    throw new Error(reply.errors?.[0]?.message ?? 'no data in the answer');
  }
  return new Map(
    reply.data.nodes
      .filter((node: any) => node?.usesCustomOpenGraphImage)
      .map((node: any) => [node.id, node.openGraphImageUrl]),
  );
}

export async function pages(get: Get, path: string): Promise<any[]> {
  const all: any[] = [];
  for (let page = 1; ; page++) {
    const batch = await get(
      `${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`,
    );
    all.push(...batch);
    if (batch.length < 100) return all;
  }
}

/**
 * Every public repository of the organization, and the ones members made in their own account through the portal.
 * Nothing has to be registered: a repository appears once it exists and disappears once it is deleted.
 */
export async function readRepositories(
  get: Get,
  org: string,
  extras: Extras = {},
  readImages: ReadImages = async () => new Map(),
): Promise<Entity[]> {
  const members: string[] = (await pages(get, `/orgs/${org}/members`)).map(
    m => m.login,
  );
  const repos: Repo[] = await pages(get, `/orgs/${org}/repos?type=public`);
  const templates = repos
    .filter(r => !r.archived && r.topics?.includes(TEMPLATE_TOPIC))
    .map(toTemplateLocation);
  // A search query is limited to 256 characters, so ask for a few members at a time.
  for (let i = 0; i < members.length; i += 5) {
    const users = members.slice(i, i + 5).map(m => `user:${m}`);
    const q = encodeURIComponent([`topic:${PORTAL_TOPIC}`, ...users].join(' '));
    const found = await get(`/search/repositories?per_page=100&q=${q}`);
    if (found.incomplete_results) throw new Error('incomplete search results');
    repos.push(...found.items);
  }
  const images = await readImages(repos.flatMap(r => r.node_id ?? []));
  const components = new Map(
    repos.map(repo => {
      const image = images.get(repo.node_id ?? '');
      const entity = toComponent(repo, org, extras, image);
      return [entity.metadata.name.toLowerCase(), entity];
    }),
  );
  return [toGroup(org, members), ...templates, ...components.values()];
}

/** The listed repositories, and who they belong to. One that is gone or private is left out, so that the others stay current. */
export async function readReferences(
  get: Get,
  references: References,
  readImages: ReadImages = async () => new Map(),
  onMissing: (repository: string) => void = () => {},
): Promise<Entity[]> {
  const found = await Promise.all(
    Object.entries(references).flatMap(([source, list]) =>
      list.map(async reference => {
        const repo: Repo | undefined = await get(
          `/repos/${reference.repository}`,
        );
        // Everyone who signs in sees the catalog, whatever the portal itself may read
        if (!repo || repo.private) {
          onMissing(reference.repository);
          return [];
        }
        return [{ source, reference, repo }];
      }),
    ),
  ).then(all => all.flat());
  const images = await readImages(found.flatMap(f => f.repo.node_id ?? []));
  const owners = new Map(found.map(f => [f.repo.owner.login, f.source]));
  return [
    ...Array.from(owners, ([owner, source]) => toGroup(owner, [], source)),
    ...found.map(({ source, reference, repo }) =>
      toReference(repo, source, reference, images.get(repo.node_id ?? '')),
    ),
  ];
}

class RepositoryProvider implements EntityProvider {
  private connection?: EntityProviderConnection;
  constructor(
    private readonly name: string,
    private readonly read: () => Promise<Entity[]>,
  ) {}

  getProviderName() {
    return this.name;
  }

  async connect(connection: EntityProviderConnection) {
    this.connection = connection;
  }

  async refresh() {
    const entities = await this.read(); // a failed read throws, and the catalog keeps what it had
    await this.connection?.applyMutation({
      type: 'full',
      entities: entities.map(entity => ({
        entity,
        locationKey: this.getProviderName(),
      })),
    });
  }
}

export default createBackendModule({
  pluginId: 'catalog',
  moduleId: 'caldova-repositories',
  register({ registerInit }) {
    registerInit({
      deps: {
        catalog: catalogProcessingExtensionPoint,
        config: coreServices.rootConfig,
        logger: coreServices.logger,
        scheduler: coreServices.scheduler,
      },
      async init({ catalog, config, logger, scheduler }) {
        const org = config.getString('organization.name');
        const credentials = DefaultGithubCredentialsProvider.fromIntegrations(
          ScmIntegrations.fromConfig(config),
        );
        const request = async (path: string, body?: object) => {
          const { headers } = await credentials.getCredentials({
            url: `https://github.com/${org}`,
          });
          const reply = await fetch(`https://api.github.com${path}`, {
            method: body ? 'POST' : 'GET',
            body: body && JSON.stringify(body),
            headers: { ...headers, accept: 'application/vnd.github+json' },
            signal: AbortSignal.timeout(20_000),
          });
          if (!reply.ok) {
            throw new Error(
              `GitHub answered ${reply.status} for ${path.split('?')[0]}`,
            );
          }
          return reply.json();
        };
        const get: Get = path => request(path);
        // The pictures are only decoration: without an answer, the catalog goes on with the ones it had.
        const images = new Map<string, string>();
        const readImages: ReadImages = async ids => {
          try {
            const found = new Map<string, string>();
            for (let i = 0; i < ids.length; i += 100) {
              const reply = await request('/graphql', {
                query:
                  'query($ids:[ID!]!){nodes(ids:$ids){...on Repository{id usesCustomOpenGraphImage openGraphImageUrl}}}',
                variables: { ids: ids.slice(i, i + 100) },
              });
              toImages(reply).forEach((url, id) => found.set(id, url));
            }
            for (const id of ids) images.delete(id);
            found.forEach((url, id) => images.set(id, url));
          } catch (error) {
            logger.warn(`Could not read social preview images: ${error}`);
          }
          return images;
        };
        const extras = config.getOptional<Extras>('portal.components');
        const provider = new RepositoryProvider('caldova-repositories', () =>
          readRepositories(get, org, extras, readImages),
        );
        catalog.addEntityProvider(provider);
        await scheduler.scheduleTask({
          id: 'caldova-repositories-refresh',
          frequency: { minutes: 1 },
          timeout: { minutes: 2 },
          initialDelay: { seconds: 10 },
          fn: () => provider.refresh(),
        });

        const listed = config.getOptional<References>('portal.references');
        // They are public: an organization that refuses the portal's sign-in still answers without one.
        const getPublic: Get = async path => {
          try {
            return await get(path);
          } catch {
            const reply = await fetch(`https://api.github.com${path}`, {
              headers: { accept: 'application/vnd.github+json' },
              signal: AbortSignal.timeout(20_000),
            });
            if (reply.status === 404) return undefined;
            if (!reply.ok) {
              throw new Error(`GitHub answered ${reply.status} for ${path}`);
            }
            return reply.json();
          }
        };
        const references = new RepositoryProvider('caldova-references', () =>
          readReferences(getPublic, listed ?? {}, readImages, repository =>
            logger.warn(`There is no public repository ${repository}`),
          ),
        );
        catalog.addEntityProvider(references);
        await scheduler.scheduleTask({
          id: 'caldova-references-refresh',
          frequency: { minutes: 10 },
          timeout: { minutes: 2 },
          initialDelay: { seconds: 10 },
          fn: () => references.refresh(),
        });
      },
    });
  },
});
