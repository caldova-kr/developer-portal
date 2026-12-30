import {
  discoveryApiRef,
  fetchApiRef,
  githubAuthApiRef,
  translationApiRef,
} from '@backstage/frontend-plugin-api';
import { mockApis } from '@backstage/frontend-test-utils';
import { scaffolderApiRef } from '@backstage/plugin-scaffolder-react';
import { deleteRepository, runTemplate } from './tools';

const template = {
  title: '이벤트 노트',
  steps: [
    {
      title: '1',
      schema: {
        properties: { year: { title: '연도' } },
        dependencies: {
          month: ['year'],
          year: {
            oneOf: [
              { properties: { year: { const: 1 } } },
              { properties: { place: { title: '장소', default: '서울' } } },
            ],
          },
        },
      },
    },
    {
      title: '2',
      schema: {
        properties: {
          owner: {
            default: 'org',
            'ui:field': 'RepoOwner',
            'ui:options': { org: 'org' },
          },
        },
      },
    },
  ],
};

function setup(
  confirmed: boolean,
  reply = new Response(null, { status: 204 }),
) {
  const scaffold = jest.fn(async (_: any) => ({ taskId: 't1' }));
  const fetch = jest.fn(async (..._: any[]) => reply);
  const apis = new Map<any, any>([
    [
      scaffolderApiRef,
      { getTemplateParameterSchema: async () => template, scaffold },
    ],
    [githubAuthApiRef, { getAccessToken: async () => 'gh-token' }],
    [discoveryApiRef, { getBaseUrl: async (id: string) => `http://b/${id}` }],
    [fetchApiRef, { fetch }],
    [translationApiRef, mockApis.translation()],
  ]);
  const confirm = jest.fn(async (request: any) => ({
    confirmed,
    typed: request.typeToConfirm ?? '',
  }));
  return {
    scaffold,
    fetch,
    ctx: { apis, confirm, navigate: jest.fn() } as any,
  };
}

const run = (values: object, ctx: any) =>
  runTemplate.handler(
    { templateRef: 'template:default/t', values } as any,
    ctx,
  );

describe('assistant tools of this portal', () => {
  beforeEach(() => {
    window.fetch = jest.fn(async (url: any) =>
      Response.json(
        String(url).includes('installations')
          ? {
              installations: [
                { app_slug: 'caldova-kr-portal', account: { login: 'Me' } },
              ],
            }
          : { login: 'Me' },
      ),
    ) as any;
  });

  it('runs a template only when the person approves what it shows', async () => {
    const no = setup(false);
    expect(await run({ year: 2027 }, no.ctx)).toEqual({ declined: true });
    expect(no.scaffold).not.toHaveBeenCalled();

    const yes = setup(true);
    expect(await run({ year: 2027 }, yes.ctx)).toMatchObject({ taskId: 't1' });
    expect(yes.scaffold.mock.calls[0][0]).toEqual({
      templateRef: 'template:default/t',
      values: { year: 2027, owner: 'org' },
      secrets: undefined,
    });
    expect(yes.ctx.confirm.mock.calls[0][0].details).toEqual([
      { label: '연도', value: '2027' },
      { label: 'owner', value: 'org' },
    ]);
  });

  it('uses the person’s own GitHub sign-in for their account, and tells the model nothing of it', async () => {
    const { ctx, scaffold } = setup(true);
    const answer = await run({ year: 2027, owner: 'me' }, ctx);
    expect(scaffold.mock.calls[0][0]).toMatchObject({
      values: { owner: 'Me' },
      secrets: { GITHUB_USER_TOKEN: 'gh-token' },
    });
    expect(JSON.stringify([answer, ctx.confirm.mock.calls])).not.toContain(
      'gh-token',
    );
  });

  it('knows values behind a condition, and leaves their defaults alone', async () => {
    const { ctx, scaffold } = setup(true);
    await run({ year: 2027 }, ctx);
    await run({ year: 2027, place: '부산' }, ctx);
    expect(scaffold.mock.calls.map(([call]) => call.values)).toEqual([
      { year: 2027, owner: 'org' },
      { year: 2027, place: '부산', owner: 'org' },
    ]);
  });

  it('passes the organization on as it is written in the template', async () => {
    const { ctx, scaffold } = setup(true);
    await run({ year: 2027, owner: 'ORG' }, ctx);
    expect(scaffold.mock.calls[0][0]).toMatchObject({
      values: { owner: 'org' },
      secrets: undefined,
    });
  });

  it('refuses someone else’s account and values the template does not have', async () => {
    const { ctx, scaffold } = setup(true);
    expect(await run({ owner: 'other' }, ctx)).toHaveProperty('error');
    expect(await run({ nope: 1 }, ctx)).toHaveProperty('error');
    expect(scaffold).not.toHaveBeenCalled();
  });

  it('deletes after the name was typed, and passes on why the portal refused', async () => {
    const repository = 'org/notes';
    const no = setup(false);
    expect(await deleteRepository.handler({ repository }, no.ctx)).toEqual({
      declined: true,
    });
    expect(no.fetch).not.toHaveBeenCalled();

    const yes = setup(true);
    expect(
      await deleteRepository.handler({ repository }, yes.ctx),
    ).toMatchObject({ deleted: repository });
    expect(yes.ctx.confirm.mock.calls[0][0].typeToConfirm).toBe(repository);
    const [url, init] = yes.fetch.mock.calls[0];
    expect(url).toBe('http://b/repositories/org/notes');
    expect(init).toMatchObject({
      method: 'DELETE',
      headers: { 'x-github-token': 'gh-token' },
      body: JSON.stringify({ confirm: repository }),
    });

    const refused = setup(
      true,
      Response.json({ error: { message: '본인 것만' } }, { status: 403 }),
    );
    expect(await deleteRepository.handler({ repository }, refused.ctx)).toEqual(
      { error: '본인 것만' },
    );
  });

  it('asks about a deletion only once it could go ahead at once', async () => {
    const { ctx, fetch } = setup(true);
    let signIn = (_: string) => {};
    ctx.apis.set(githubAuthApiRef, {
      getAccessToken: () => new Promise(resolve => (signIn = resolve)),
    });
    const deleting = deleteRepository.handler({ repository: 'org/notes' }, ctx);
    await new Promise(resolve => setTimeout(resolve));
    expect(ctx.confirm).not.toHaveBeenCalled();

    signIn('gh-token');
    await deleting;
    expect(ctx.confirm).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
