import express from 'express';
import request from 'supertest';
import { limitAssistant } from './assistantAccess';

const part = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');
const token = (sub: string, typ = 'vnd.backstage.plugin') =>
  `Bearer ${part({ typ, alg: 'ES256' })}.${part({ sub })}.sig`;

const raw = (payload: string) =>
  `Bearer ${part({ typ: 'vnd.backstage.plugin', alg: 'ES256' })}.${Buffer.from(
    payload,
  ).toString('base64url')}.sig`;

describe('limitAssistant', () => {
  const app = express();
  app.use(limitAssistant({ warn: jest.fn() }));
  app.use((_req, res) => {
    res.status(200).end();
  });
  const ask = async (
    method: 'get' | 'post' | 'delete',
    path: string,
    as: string,
  ) => (await request(app)[method](path).set('authorization', as)).status;
  const actions = '/api/catalog/.backstage/actions/v1/actions';

  // AI Assistants signs as `assistants`, and the generated screens as `screens`.
  const names = ['assistant', 'assistants', 'screens'];

  it.each(names)(
    'lets %s list actions and use the ones that read',
    async name => {
      const as = token(name);
      expect(await ask('get', actions, as)).toBe(200);
      expect(
        await ask(
          'post',
          `${actions}/catalog%3Aquery-catalog-entities/invoke`,
          as,
        ),
      ).toBe(200);
    },
  );

  it.each([
    ['delete', '/api/catalog/entities/by-uid/1'],
    ['get', '/api/catalog/entities'],
    ['post', `${actions}/catalog%3Aunregister-entity/invoke`],
    ['post', '/api/scaffolder/.backstage/actions/v2/actions/x/invoke'],
    ['post', '/api/scaffolder/v2/tasks'],
    ['post', `${actions}/%E0%A4%A/invoke`],
    ['post', '/api/repositories/created'],
    ['get', '/api/permission/authorize'],
    ['post', '/api/permission/authorize/x'],
    ['post', '/api/permission/policies'],
  ] as const)('refuses it %s %s', async (method, path) => {
    for (const name of names) {
      expect(await ask(method, path, token(name))).toBe(403);
    }
    expect(await ask(method, path, token('scaffolder'))).toBe(200);
    expect(
      await ask(method, path, token('user:default/a', 'vnd.backstage.user')),
    ).toBe(200);
  });

  it('lets it ask what the person may do', async () => {
    expect(
      await ask('post', '/api/permission/authorize', token('assistants')),
    ).toBe(200);
  });

  // Each of these is the assistant to Backstage, or might be.
  it.each([
    ['a list', '{"sub":["assistant"]}'],
    ['a byte order mark', '\ufeff{"sub":"assistant"}'],
    ['two subjects', '{"sub":"scaffolder","sub":"assistant"}'],
    ['none', '{}'],
    ['no JSON', 'assistant'],
  ])('is not fooled by a subject that is %s', async (_, payload) => {
    expect(
      await ask('delete', '/api/catalog/entities/by-uid/1', raw(payload)),
    ).toBe(403);
  });

  it('looks in the cookie too', async () => {
    const reply = await request(app)
      .get('/api/catalog/entities')
      .set('cookie', `a=b; backstage-auth=${token('assistant').slice(7)}`);
    expect(reply.status).toBe(403);
  });
});
