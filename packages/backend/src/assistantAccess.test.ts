import express from 'express';
import request from 'supertest';
import { limitAssistant } from './assistantAccess';

const part = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');
const token = (sub: string, typ = 'vnd.backstage.plugin') =>
  `Bearer ${part({ typ, alg: 'ES256' })}.${part({ sub })}.sig`;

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

  it('lets the assistant list actions and use the ones that read', async () => {
    const as = token('assistant');
    expect(await ask('get', actions, as)).toBe(200);
    expect(
      await ask(
        'post',
        `${actions}/catalog%3Aquery-catalog-entities/invoke`,
        as,
      ),
    ).toBe(200);
  });

  it.each([
    ['delete', '/api/catalog/entities/by-uid/1'],
    ['get', '/api/catalog/entities'],
    ['post', `${actions}/catalog%3Aunregister-entity/invoke`],
    ['post', '/api/scaffolder/.backstage/actions/v2/actions/x/invoke'],
    ['post', '/api/scaffolder/v2/tasks'],
    ['post', `${actions}/%E0%A4%A/invoke`],
    ['post', '/api/repositories/created'],
  ] as const)('refuses it %s %s', async (method, path) => {
    expect(await ask(method, path, token('assistant'))).toBe(403);
    expect(await ask(method, path, token('scaffolder'))).toBe(200);
    expect(
      await ask(method, path, token('user:default/a', 'vnd.backstage.user')),
    ).toBe(200);
  });
});
