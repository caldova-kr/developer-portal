import {
  mockCredentials,
  mockErrorHandler,
  mockServices,
  TestDatabases,
} from '@backstage/backend-test-utils';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import express from 'express';
import request from 'supertest';
import {
  createRouter,
  Github,
  OwnRepositories,
  toActivity,
} from './ownRepositories';

const ORG = 'caldova-kr';
const TOKENS: Record<string, string> = { 'gh-alice': 'Alice', 'gh-bob': 'bob' };

const person = (name: string, login: string) => ({
  apiVersion: 'backstage.io/v1alpha1',
  kind: 'User',
  metadata: { name, annotations: { 'github.com/user-login': login } },
  spec: { memberOf: [] },
});
const component = (
  name: string,
  slug: string,
  owner: string,
  tags = ['x'],
) => ({
  apiVersion: 'backstage.io/v1alpha1',
  kind: 'Component',
  metadata: { name, tags, annotations: { 'github.com/project-slug': slug } },
  spec: { type: 'repository', lifecycle: 'production', owner },
});

describe('ownRepositories', () => {
  const databases = TestDatabases.create({ ids: ['SQLITE_3'] });
  let repos: Record<string, any>;
  let deleted: Array<{ path: string; token?: string }>;
  let app: express.Express;
  let repositories: OwnRepositories;

  const github: Github = async (method, path, { token } = {}) => {
    if (path === '/user') {
      const login = TOKENS[token ?? ''];
      return login
        ? { status: 200, body: { login } }
        : { status: 401, body: {} };
    }
    const id = /^\/repositories\/(\d+)$/.exec(path)?.[1];
    if (id) {
      const repo = Object.values(repos).find(r => String(r.id) === id);
      return repo ? { status: 200, body: repo } : { status: 404, body: {} };
    }
    const name = path.replace('/repos/', '').toLowerCase();
    if (method === 'DELETE') {
      deleted.push({ path, token });
      return { status: 204, body: null };
    }
    return repos[name]
      ? { status: 200, body: repos[name] }
      : { status: 404, body: {} };
  };

  const as = (user: string) =>
    mockCredentials.user.header(`user:default/${user}`);
  const remove = (
    name: string,
    user: string,
    token?: string,
    confirm = name,
  ) => {
    const call = request(app)
      .delete(`/${name}`)
      .set('authorization', as(user))
      .send({ confirm });
    return token ? call.set('x-github-token', token) : call;
  };

  beforeEach(async () => {
    deleted = [];
    repos = {
      'caldova-kr/notes': { id: 1, full_name: 'caldova-kr/notes', topics: [] },
      'caldova-kr/old': { id: 2, full_name: 'caldova-kr/old', topics: [] },
      'caldova-kr/x-template': {
        id: 3,
        full_name: 'caldova-kr/x-template',
        topics: ['backstage-template'],
      },
      'caldova-kr/renamed': { id: 1, full_name: 'caldova-kr/notes' },
      'alice/mine': {
        id: 5,
        full_name: 'Alice/mine',
        topics: ['caldova-portal'],
      },
      'alice/older': {
        id: 6,
        full_name: 'Alice/older',
        topics: ['caldova-portal'], // added by hand, to have it in the catalog
      },
    };
    const knex = await databases.init('SQLITE_3');
    repositories = await OwnRepositories.create(
      mockServices.database({ knex }),
      github,
      catalogServiceMock({
        entities: [
          person('alice', 'Alice'),
          person('bob', 'bob'),
          component('notes', 'caldova-kr/notes', `group:default/${ORG}`),
          component('x-template', 'caldova-kr/x-template', 'group:default/a', [
            'backstage-template',
          ]),
          component('alice.mine', 'Alice/mine', 'user:default/alice', [
            'caldova-portal',
          ]),
        ],
      }),
      ORG,
    );
    await repositories.record({
      githubId: 1,
      fullName: 'caldova-kr/notes',
      createdBy: 'user:default/Alice',
    });
    await repositories.record({
      githubId: 3,
      fullName: 'caldova-kr/x-template',
      createdBy: 'user:default/alice',
    });
    await repositories.record({
      githubId: 5,
      fullName: 'Alice/mine',
      createdBy: 'user:default/alice',
    });
    app = express();
    app.use(
      await createRouter({
        repositories,
        httpAuth: mockServices.httpAuth(),
        auditor: mockServices.auditor.mock({
          createEvent: async () => ({
            success: async () => {},
            fail: async () => {},
          }),
        }),
      }),
    );
    app.use(mockErrorHandler());
  });

  it('lets people delete what they made, once', async () => {
    expect((await remove('caldova-kr/notes', 'alice', 'gh-alice')).status).toBe(
      204,
    );
    // The App deletes in the organization, the person in their own account.
    expect((await remove('Alice/mine', 'alice', 'gh-alice')).status).toBe(204);
    expect(deleted).toEqual([
      { path: '/repos/caldova-kr/notes', token: undefined },
      { path: '/repos/Alice/mine', token: 'gh-alice' },
    ]);
    expect((await remove('caldova-kr/notes', 'alice', 'gh-alice')).status).toBe(
      403,
    );
  });

  it.each([
    ['someone else’s', 'caldova-kr/notes', 'bob', 'gh-bob', undefined, 403],
    [
      'one without a record',
      'caldova-kr/old',
      'alice',
      'gh-alice',
      undefined,
      403,
    ],
    [
      'a template, even one’s own',
      'caldova-kr/x-template',
      'alice',
      'gh-alice',
      undefined,
      403,
    ],
    [
      'one that now goes by another name',
      'caldova-kr/renamed',
      'alice',
      'gh-alice',
      undefined,
      403,
    ],
    ['another person’s account', 'Alice/mine', 'bob', 'gh-bob', undefined, 403],
    [
      'a personal one the portal did not make',
      'Alice/older',
      'alice',
      'gh-alice',
      undefined,
      403,
    ],
    [
      'with another person’s GitHub account',
      'caldova-kr/notes',
      'alice',
      'gh-bob',
      undefined,
      403,
    ],
    [
      'without signing in to GitHub',
      'caldova-kr/notes',
      'alice',
      undefined,
      undefined,
      401,
    ],
    [
      'without typing its name',
      'caldova-kr/notes',
      'alice',
      'gh-alice',
      'notes',
      400,
    ],
  ])('refuses to delete %s', async (_, name, user, token, confirm, status) => {
    expect((await remove(name, user, token, confirm)).status).toBe(status);
    expect(deleted).toEqual([]);
  });

  it('refuses plugins, even ones acting for the person', async () => {
    const onBehalf = await request(app)
      .delete('/caldova-kr/notes')
      .set(
        'authorization',
        // What a token on behalf of a user turns into; the mocks have no helper for it.
        `Bearer mock-user-token:${JSON.stringify({
          sub: 'user:default/alice',
          actor: { subject: 'plugin:assistant' },
        })}`,
      )
      .set('x-github-token', 'gh-alice')
      .send({ confirm: 'caldova-kr/notes' });
    expect(onBehalf.status).toBe(403);
    expect(deleted).toEqual([]);
  });

  it('takes records from the scaffolder only, and keeps the first', async () => {
    const body = {
      githubId: 1,
      fullName: 'caldova-kr/notes',
      createdBy: 'user:default/bob',
    };
    const post = (header: string) =>
      request(app).post('/created').set('authorization', header).send(body);
    expect((await post(as('bob'))).status).toBe(403);
    const plugin = (subject: string) =>
      mockCredentials.service.header({
        onBehalfOf: mockCredentials.service(subject),
        targetPluginId: 'test',
      });
    expect((await post(plugin('plugin:assistant'))).status).toBe(403);
    expect((await post(plugin('plugin:scaffolder'))).status).toBe(204);
    expect((await remove('caldova-kr/notes', 'bob', 'gh-bob')).status).toBe(
      403,
    );
  });

  it('lists what a person made and what they may delete', async () => {
    const mine = await repositories.list(
      'user:default/alice',
      mockCredentials.user('user:default/alice'),
    );
    expect(
      Object.fromEntries(mine.map(r => [r.fullName, r.canDelete])),
    ).toEqual({
      'caldova-kr/notes': true,
      'caldova-kr/x-template': false,
      'Alice/mine': true,
    });
    expect(mine.find(r => r.fullName === 'Alice/mine')?.entityRef).toBe(
      'component:default/alice.mine',
    );

    // Renamed and deleted on GitHub itself
    repos = {
      'caldova-kr/new-name': { id: 1, full_name: 'caldova-kr/new-name' },
    };
    const now = await repositories.list(
      'user:default/alice',
      mockCredentials.user('user:default/alice'),
    );
    expect(now.map(r => r.fullName)).toEqual(['caldova-kr/new-name']);

    // Given to someone else
    repos = { 'bob/notes': { id: 1, full_name: 'bob/notes' } };
    const moved = await repositories.list(
      'user:default/alice',
      mockCredentials.user('user:default/alice'),
    );
    expect(moved.map(r => r.canDelete)).toEqual([false]);
    expect(
      await repositories.list('user:default/bob', mockCredentials.user()),
    ).toEqual([]);
  });

  it('counts activity, and copes with parts GitHub leaves out', () => {
    const commit = (date: string, login: string) => ({
      committedDate: `${date}T01:00:00Z`,
      messageHeadline: 'm',
      author: { user: { login } },
    });
    expect(
      toActivity(
        {
          issues: null,
          defaultBranchRef: {
            target: {
              history: {
                totalCount: 250,
                nodes: [
                  commit('2026-12-01', 'a'),
                  commit('2026-12-01', 'constructor'),
                ],
              },
            },
          },
        },
        'o/r',
        '2026-10-01',
      ),
    ).toMatchObject({
      openIssues: null,
      totalCommits: 250,
      countedCommits: 2,
      commitsByDay: { '2026-12-01': 2 },
      commitsByAuthor: { a: 1, constructor: 1 },
      languages: [],
    });
    expect(toActivity({ defaultBranchRef: null }, 'o/r', '')).toMatchObject({
      totalCommits: 0,
      recentCommits: [],
    });
  });
});
