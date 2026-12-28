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
/** from-<template>: which template a repository was made with. */
const FROM_TOPIC = /^from-([a-z0-9][a-z0-9-]*)$/;
const TAG = /^[a-z0-9+#]+(-[a-z0-9+#]+)*$/;

export interface Repo {
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  homepage: string | null;
  has_pages: boolean;
  is_template?: boolean;
  archived: boolean;
  topics?: string[];
  created_at: string;
  default_branch: string;
  owner: { login: string };
}

function siteOf(repo: Repo): string | undefined {
  if (repo.homepage && /^https:\/\//.test(repo.homepage)) return repo.homepage;
  return repo.has_pages
    ? `https://${repo.owner.login.toLowerCase()}.github.io/${repo.name}/`
    : undefined;
}

/** What a repository offers beyond itself; from portal.components in the config. */
export type Extras = Record<string, { providesApis?: string[] }>;

export function toComponent(
  repo: Repo,
  org: string,
  extras: Extras = {},
): Entity {
  const inOrg = repo.owner.login.toLowerCase() === org.toLowerCase();
  const site = siteOf(repo);
  const name = (inOrg ? repo.name : `${repo.owner.login}.${repo.name}`)
    .replace(/^[^A-Za-z0-9]+/, '')
    .slice(0, 63)
    .replace(/[^A-Za-z0-9]+$/, '');
  const template = repo.topics?.map(t => FROM_TOPIC.exec(t)?.[1]).find(Boolean);
  const providesApis = inOrg ? extras[repo.name]?.providesApis : undefined;
  let type = 'repository';
  if (repo.is_template || (inOrg && repo.topics?.includes(TEMPLATE_TOPIC)))
    type = 'template-repository';
  else if (site) type = 'website';
  return {
    apiVersion: 'backstage.io/v1alpha1',
    kind: 'Component',
    metadata: {
      name,
      title: inOrg ? repo.name : repo.full_name,
      description: repo.description ?? undefined,
      tags: (repo.topics ?? []).filter(t => TAG.test(t)),
      annotations: {
        'backstage.io/managed-by-location': `url:${repo.html_url}`,
        'backstage.io/managed-by-origin-location': `url:${repo.html_url}`,
        'backstage.io/source-location': `url:${repo.html_url}/tree/${repo.default_branch}/`,
        'github.com/project-slug': repo.full_name,
        'portal.caldova-kr/created-at': repo.created_at,
        ...(site && { 'portal.caldova-kr/site': site }),
      },
      links: [
        ...(site ? [{ url: site, title: '사이트', icon: 'web' }] : []),
        { url: repo.html_url, title: 'GitHub 레포', icon: 'github' },
        { url: `${repo.html_url}/actions`, title: '배포 · 실행 기록' },
      ],
    },
    spec: {
      type,
      lifecycle: repo.archived ? 'deprecated' : 'production',
      owner: inOrg
        ? `group:default/${org}`
        : `user:default/${repo.owner.login}`,
      ...(template && { scaffoldedFrom: `template:default/${template}` }),
      ...(providesApis && { providesApis }),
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

export function toGroup(org: string, members: string[]): Entity {
  const location = `url:https://github.com/${org}`;
  return {
    apiVersion: 'backstage.io/v1alpha1',
    kind: 'Group',
    metadata: {
      name: org,
      annotations: {
        'backstage.io/managed-by-location': location,
        'backstage.io/managed-by-origin-location': location,
      },
    },
    spec: { type: 'organization', children: [], members },
  };
}

type Get = (path: string) => Promise<any>;

async function pages(get: Get, path: string): Promise<any[]> {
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
  const components = new Map(
    repos.map(repo => {
      const entity = toComponent(repo, org, extras);
      return [entity.metadata.name.toLowerCase(), entity];
    }),
  );
  return [toGroup(org, members), ...templates, ...components.values()];
}

class RepositoryProvider implements EntityProvider {
  private connection?: EntityProviderConnection;
  constructor(private readonly read: () => Promise<Entity[]>) {}

  getProviderName() {
    return 'caldova-repositories';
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
        scheduler: coreServices.scheduler,
      },
      async init({ catalog, config, scheduler }) {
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
          if (!reply.ok) {
            throw new Error(
              `GitHub answered ${reply.status} for ${path.split('?')[0]}`,
            );
          }
          return reply.json();
        };
        const extras = config.getOptional<Extras>('portal.components');
        const provider = new RepositoryProvider(() =>
          readRepositories(get, org, extras),
        );
        catalog.addEntityProvider(provider);
        await scheduler.scheduleTask({
          id: 'caldova-repositories-refresh',
          frequency: { minutes: 1 },
          timeout: { minutes: 2 },
          initialDelay: { seconds: 10 },
          fn: () => provider.refresh(),
        });
      },
    });
  },
});
