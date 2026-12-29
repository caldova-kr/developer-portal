import {
  AuditorService,
  coreServices,
  createBackendPlugin,
  DatabaseService,
} from '@backstage/backend-plugin-api';
import type { BackstageCredentials } from '@backstage/backend-plugin-api';
import { actionsRegistryServiceRef } from '@backstage/backend-plugin-api/alpha';
import type { Entity } from '@backstage/catalog-model';
import {
  AuthenticationError,
  InputError,
  NotAllowedError,
  NotFoundError,
} from '@backstage/errors';
import {
  DefaultGithubCredentialsProvider,
  ScmIntegrations,
} from '@backstage/integration';
import {
  CatalogService,
  catalogServiceRef,
} from '@backstage/plugin-catalog-node';
import express from 'express';
import Router from 'express-promise-router';
import { z } from 'zod';
import { PORTAL_TOPIC, TEMPLATE_TOPIC } from './repositories';

const TABLE = 'created_repositories';
const SLUG = 'github.com/project-slug';
const FULL_NAME = /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/;

/** One request to GitHub. `token` is the signed-in person's own; without it, the portal's GitHub App asks. */
export type Github = (
  method: 'GET' | 'DELETE' | 'POST',
  path: string,
  options?: { token?: string; body?: object },
) => Promise<{ status: number; body: any }>;

type Database = Awaited<ReturnType<DatabaseService['getClient']>>;

interface Row {
  github_id: string;
  full_name: string;
  created_by: string;
  created_at: string;
  deleted_at: string | null;
}

export interface Created {
  githubId: number;
  fullName: string;
  createdBy: string;
}

const ACTIVITY = `query($owner:String!,$name:String!,$since:GitTimestamp!){repository(owner:$owner,name:$name){
  createdAt pushedAt stargazerCount forkCount
  issues(states:OPEN){totalCount} pullRequests(states:OPEN){totalCount}
  languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name color}}}
  defaultBranchRef{name target{... on Commit{history(first:100,since:$since){totalCount
    nodes{committedDate messageHeadline additions deletions author{name user{login}}}}}}}}}`;

const same = (a: string, b: string) =>
  a.toLocaleLowerCase('en-US') === b.toLocaleLowerCase('en-US');

const isTemplate = (repo: { is_template?: boolean; topics?: string[] }) =>
  Boolean(repo.is_template || repo.topics?.includes(TEMPLATE_TOPIC));

/**
 * Which repositories a person made through the portal, and deleting those.
 *
 * On GitHub the portal's App is the creator of every repository in the organization, so who asked for one is written
 * down here when it is made. The numeric id is what counts: a name can be given to another repository later.
 */
export class OwnRepositories {
  constructor(
    private readonly db: Database,
    private readonly github: Github,
    private readonly catalog: CatalogService,
    private readonly org: string,
  ) {}

  static async create(
    database: DatabaseService,
    github: Github,
    catalog: CatalogService,
    org: string,
  ) {
    const db = await database.getClient();
    if (!(await db.schema.hasTable(TABLE))) {
      await db.schema.createTable(TABLE, table => {
        table.string('github_id').primary();
        table.string('full_name').notNullable();
        table.string('created_by').notNullable().index();
        table.string('created_at').notNullable();
        table.string('deleted_at');
      });
    }
    return new OwnRepositories(db, github, catalog, org);
  }

  async record({ githubId, fullName, createdBy }: Created) {
    await this.db<Row>(TABLE)
      .insert({
        github_id: String(githubId),
        full_name: fullName,
        created_by: createdBy.toLocaleLowerCase('en-US'),
        created_at: new Date().toISOString(),
      })
      .onConflict('github_id')
      .ignore(); // the first answer stays: nobody can take over a repository by recording it again
  }

  private async created(userRef: string): Promise<Row[]> {
    return this.db<Row>(TABLE)
      .where({ created_by: userRef.toLocaleLowerCase('en-US') })
      .whereNull('deleted_at')
      .orderBy('created_at', 'desc');
  }

  async list(userRef: string, credentials: BackstageCredentials) {
    const rows = await this.created(userRef);
    const { items } = await this.catalog.getEntities(
      {
        filter: [
          { kind: 'Component', 'spec.owner': userRef },
          ...(rows.length
            ? [
                {
                  kind: 'Component',
                  [`metadata.annotations.${SLUG}`]: rows.map(r => r.full_name),
                },
              ]
            : []),
        ],
      },
      { credentials },
    );
    const known = new Map(
      items.map(e => [slugOf(e).toLocaleLowerCase('en-US'), e]),
    );
    const inOrg = rows.map(row => ({
      fullName: row.full_name,
      createdAt: row.created_at,
      entity: known.get(row.full_name.toLocaleLowerCase('en-US')),
    }));
    const personal = items
      .filter(e => !same(slugOf(e).split('/')[0], this.org))
      .map(entity => ({
        fullName: slugOf(entity),
        createdAt:
          entity.metadata.annotations?.['portal.caldova-kr/created-at'] ?? '',
        entity: entity as Entity | undefined,
      }));
    return [...inOrg, ...personal].map(({ fullName, createdAt, entity }) => {
      const tags = entity?.metadata.tags ?? [];
      const template =
        tags.includes(TEMPLATE_TOPIC) ||
        entity?.spec?.type === 'template-repository';
      const fromPortal =
        same(fullName.split('/')[0], this.org) || tags.includes(PORTAL_TOPIC);
      return {
        fullName,
        createdAt,
        url: `https://github.com/${fullName}`,
        title: entity?.metadata.title ?? fullName,
        description: entity?.metadata.description ?? '',
        entityRef: entity
          ? `component:default/${entity.metadata.name}`
          : undefined,
        lastPush: entity?.metadata.annotations?.['portal.caldova-kr/pushed-at'],
        canDelete: fromPortal && !template,
      };
    });
  }

  /** Deletes a repository, if every one of the conditions holds. Nothing here trusts what the caller says it is. */
  async remove(request: {
    fullName: string;
    confirm: unknown;
    userRef: string;
    credentials: BackstageCredentials;
    githubToken: string | undefined;
  }) {
    const { fullName, userRef, githubToken: token } = request;
    if (!FULL_NAME.test(fullName)) {
      throw new InputError('리포지토리 이름이 올바르지 않습니다');
    }
    if (request.confirm !== fullName) {
      throw new InputError('확인을 위해 입력한 이름이 다릅니다');
    }
    if (!token) throw new AuthenticationError('GitHub 로그인이 필요합니다');

    const user = await this.catalog.getEntityByRef(userRef, request);
    const login = user?.metadata.annotations?.['github.com/user-login'];
    const me = await this.github('GET', '/user', { token });
    if (!login || me.status !== 200 || !same(String(me.body?.login), login)) {
      throw new NotAllowedError(
        '포털에 로그인한 사람과 GitHub 계정이 다릅니다',
      );
    }

    const inOrg = same(fullName.split('/')[0], this.org);
    if (!inOrg && !same(fullName.split('/')[0], login)) {
      throw new NotAllowedError('본인이 만든 리포지토리만 지울 수 있습니다');
    }
    const found = await this.github(
      'GET',
      `/repos/${fullName}`,
      inOrg ? {} : { token },
    );
    if (found.status === 404) {
      throw new NotFoundError(`${fullName} 을 찾을 수 없습니다`);
    }
    const repo = found.body;
    // After a rename or a transfer GitHub answers for the old name too, with the repository it is now.
    if (found.status !== 200 || !same(String(repo?.full_name), fullName)) {
      throw new NotAllowedError(`${fullName} 을 확인할 수 없습니다`);
    }
    if (isTemplate(repo)) {
      throw new NotAllowedError(
        '템플릿 리포지토리는 포털에서 지울 수 없습니다',
      );
    }
    const mine = inOrg
      ? (await this.created(userRef)).some(r => r.github_id === String(repo.id))
      : Boolean(repo.topics?.includes(PORTAL_TOPIC));
    if (!mine) {
      throw new NotAllowedError(
        '포털에서 본인이 만든 기록이 있는 리포지토리만 지울 수 있습니다',
      );
    }

    const gone = await this.github(
      'DELETE',
      `/repos/${fullName}`,
      inOrg ? {} : { token },
    );
    if (gone.status !== 204) {
      throw new Error(`GitHub 이 삭제를 거부했습니다 (${gone.status})`);
    }
    await this.db<Row>(TABLE)
      .where({ github_id: String(repo.id) })
      .update({ deleted_at: new Date().toISOString() });
  }

  async activity(
    fullName: string,
    weeks: number,
    credentials: BackstageCredentials,
  ) {
    const { items } = await this.catalog.getEntities(
      {
        filter: {
          kind: 'Component',
          [`metadata.annotations.${SLUG}`]: fullName,
        },
      },
      { credentials },
    );
    if (!items.length) {
      throw new NotFoundError(`${fullName} 은 카탈로그에 없습니다`);
    }
    const [owner, name] = slugOf(items[0]).split('/');
    const since = new Date(Date.now() - weeks * 7 * 86_400_000).toISOString();
    const { body } = await this.github('POST', '/graphql', {
      body: { query: ACTIVITY, variables: { owner, name, since } },
    });
    const repo = body?.data?.repository;
    if (!repo) throw new NotFoundError(`${fullName} 의 활동을 읽지 못했습니다`);
    return toActivity(repo, `${owner}/${name}`, since);
  }
}

function slugOf(entity: Entity): string {
  return entity.metadata.annotations?.[SLUG] ?? '';
}

export function toActivity(repo: any, fullName: string, since: string) {
  const history = repo.defaultBranchRef?.target?.history;
  const commits: any[] = history?.nodes ?? [];
  const count = (key: (commit: any) => string) => {
    const totals: Record<string, number> = {};
    for (const commit of commits) {
      totals[key(commit)] = (totals[key(commit)] ?? 0) + 1;
    }
    return totals;
  };
  return {
    fullName,
    since,
    createdAt: repo.createdAt ?? null,
    pushedAt: repo.pushedAt ?? null,
    stars: repo.stargazerCount ?? 0,
    forks: repo.forkCount ?? 0,
    openIssues: repo.issues?.totalCount ?? null,
    openPullRequests: repo.pullRequests?.totalCount ?? null,
    languages: (repo.languages?.edges ?? []).map((edge: any) => ({
      name: edge.node.name,
      color: edge.node.color ?? null,
      bytes: edge.size,
    })),
    totalCommits: history?.totalCount ?? 0,
    // GitHub gives a hundred commits at a time; the counts below are of those.
    countedCommits: commits.length,
    commitsByDay: count(c => c.committedDate.slice(0, 10)),
    commitsByAuthor: count(
      c => c.author?.user?.login ?? c.author?.name ?? 'unknown',
    ),
    recentCommits: commits.slice(0, 15).map(c => ({
      date: c.committedDate,
      message: c.messageHeadline,
      author: c.author?.user?.login ?? c.author?.name ?? 'unknown',
      additions: c.additions,
      deletions: c.deletions,
    })),
  };
}

export async function createRouter(deps: {
  repositories: OwnRepositories;
  httpAuth: typeof coreServices.httpAuth.T;
  auditor: Pick<AuditorService, 'createEvent'>;
}) {
  const { repositories, httpAuth, auditor } = deps;
  const router = Router();
  router.use(express.json({ limit: '10kb' }));

  router.post('/created', async (req, res) => {
    const { principal } = await httpAuth.credentials(req, {
      allow: ['service'],
    });
    if (principal.subject !== 'plugin:scaffolder') {
      throw new NotAllowedError('Only the scaffolder records repositories');
    }
    const created = z
      .object({
        githubId: z.number().int().positive(),
        fullName: z.string().regex(FULL_NAME),
        createdBy: z.string().regex(/^user:[^/]+\/.+$/),
      })
      .safeParse(req.body);
    if (!created.success) throw new InputError('Invalid repository record');
    await repositories.record(created.data);
    res.status(204).end();
  });

  router.delete('/:owner/:name', async (req, res) => {
    const credentials = await httpAuth.credentials(req, { allow: ['user'] });
    // A plugin acting for someone is not that person. Only their own browser may ask for this.
    if (credentials.principal.actor) {
      throw new NotAllowedError('Repositories are deleted by people only');
    }
    const fullName = `${req.params.owner}/${req.params.name}`;
    const event = await auditor.createEvent({
      eventId: 'repository-delete',
      severityLevel: 'high',
      request: req,
      meta: { repository: fullName },
    });
    try {
      await repositories.remove({
        fullName,
        confirm: req.body?.confirm,
        userRef: credentials.principal.userEntityRef,
        credentials,
        githubToken: req.header('x-github-token'),
      });
      await event.success();
    } catch (error) {
      await event.fail({ error: error as Error });
      throw error;
    }
    res.status(204).end();
  });

  return router;
}

export default createBackendPlugin({
  pluginId: 'repositories',
  register(env) {
    env.registerInit({
      deps: {
        actions: actionsRegistryServiceRef,
        auditor: coreServices.auditor,
        catalog: catalogServiceRef,
        config: coreServices.rootConfig,
        database: coreServices.database,
        httpAuth: coreServices.httpAuth,
        httpRouter: coreServices.httpRouter,
        userInfo: coreServices.userInfo,
      },
      async init(deps) {
        const org = deps.config.getString('organization.name');
        const provider = DefaultGithubCredentialsProvider.fromIntegrations(
          ScmIntegrations.fromConfig(deps.config),
        );
        const github: Github = async (method, path, options = {}) => {
          const headers = options.token
            ? { authorization: `Bearer ${options.token}` }
            : (
                await provider.getCredentials({
                  url: `https://github.com/${org}`,
                })
              ).headers;
          const reply = await fetch(`https://api.github.com${path}`, {
            method,
            headers: { ...headers, accept: 'application/vnd.github+json' },
            body: options.body && JSON.stringify(options.body),
            signal: AbortSignal.timeout(20_000),
          });
          const text = await reply.text();
          return { status: reply.status, body: text ? JSON.parse(text) : null };
        };
        const repositories = await OwnRepositories.create(
          deps.database,
          github,
          deps.catalog,
          org,
        );
        deps.httpRouter.use(await createRouter({ ...deps, repositories }));

        deps.actions.register({
          name: 'list-my-repositories',
          title: 'List my repositories',
          description:
            'Repositories the signed-in user created through this portal, in the organization and in their own account, with whether they can delete each one (canDelete).',
          attributes: { readOnly: true, destructive: false, idempotent: true },
          schema: {
            input: s => s.object({}),
            output: s => s.object({ repositories: s.array(s.any()) }),
          },
          action: async ({ credentials }) => {
            const { userEntityRef } = await deps.userInfo.getUserInfo(
              credentials,
            );
            return {
              output: {
                repositories: await repositories.list(
                  userEntityRef,
                  credentials,
                ),
              },
            };
          },
        });
        deps.actions.register({
          name: 'get-repository-activity',
          title: 'Get repository activity',
          description:
            'Recent activity of a GitHub repository in the catalog: commits by day and author, recent commits, languages, open issues and pull requests. The repository is the "github.com/project-slug" annotation of its Component, as owner/name.',
          attributes: { readOnly: true, destructive: false, idempotent: true },
          schema: {
            input: s =>
              s.object({
                repository: s.string().regex(FULL_NAME),
                weeks: s.number().int().min(1).max(52).default(12),
              }),
            output: s => s.object({ activity: s.any() }),
          },
          action: async ({ input, credentials }) => ({
            output: {
              activity: await repositories.activity(
                input.repository,
                input.weeks,
                credentials,
              ),
            },
          }),
        });
      },
    });
  },
});
