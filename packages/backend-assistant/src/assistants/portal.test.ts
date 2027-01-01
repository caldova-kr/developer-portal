import {
  createBackendModule,
  coreServices,
} from '@backstage/backend-plugin-api';
import {
  mockCredentials,
  mockServices,
  startTestBackend,
} from '@backstage/backend-test-utils';
import assistantsPlugin, {
  assistantsModelProvidersExtensionPoint,
} from '@drewswiredin/backstage-plugin-assistants-backend';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import { MockLanguageModelV4, simulateReadableStream } from 'ai/test';
import type { Knex } from 'knex';
import request from 'supertest';
import { DEFINITION } from './definition';
import portalModule, {
  deleteOldConversations,
  writeDefinition,
} from './portal';

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
};
const model = new MockLanguageModelV4({
  doStream: async () => ({
    stream: simulateReadableStream({
      chunks: [
        { type: 'stream-start', warnings: [] },
        { type: 'text-start', id: '1' },
        { type: 'text-delta', id: '1', delta: 'hello' },
        { type: 'text-end', id: '1' },
        {
          type: 'finish',
          usage,
          finishReason: { unified: 'stop', raw: 'stop' },
        },
      ],
    }),
  }),
});

let db: Knex;
const inside = createBackendModule({
  pluginId: 'assistants',
  moduleId: 'test',
  register(env) {
    env.registerInit({
      deps: {
        providers: assistantsModelProvidersExtensionPoint,
        database: coreServices.database,
      },
      async init({ providers, database }) {
        providers.addProviderType('test', () => ({
          languageModel: () => model,
        }));
        db = (await database.getClient()) as unknown as Knex;
      },
    });
  },
});

const start = () =>
  startTestBackend({
    features: [
      assistantsPlugin,
      portalModule,
      inside,
      catalogServiceMock.factory({ entities: [] }),
      mockServices.rootConfig.factory({
        data: {
          app: { baseUrl: 'https://p.example' },
          backend: { baseUrl: 'https://p.example' },
          assistant: { turnsPerTenMinutes: 2 },
          assistants: {
            defaultModel: 'test:m',
            requireApproval: ['read_current_page'],
            providers: { test: { type: 'test', models: [{ name: 'm' }] } },
          },
        },
      }),
    ],
  });

const chat = (text: string) => ({
  assistantId: 'portal',
  modelId: 'test:m',
  page: { path: '/secret-page', title: 'Secret page' },
  messages: [{ id: 'm1', role: 'user', parts: [{ type: 'text', text }] }],
});

describe('AI Assistants in this portal', () => {
  it('is the assistant of this repository, held to its rules', async () => {
    const { server } = await start();
    const as = (name: string) =>
      mockCredentials.user.header(`user:default/${name}`);

    const status = await request(server)
      .get('/api/assistants/status')
      .set('authorization', as('a'));
    expect(status.status).toBe(200);
    expect(status.body.assistants).toMatchObject([
      { id: 'portal', title: DEFINITION.title, isDefault: true },
    ]);
    expect(status.body.requireApproval).toEqual(['read_current_page']);

    const ask = (name: string, path = '/api/assistants/chat') =>
      request(server)
        .post(path)
        .set('authorization', as(name))
        .send(chat('hi'));
    const reply = await ask('a');
    expect(reply.status).toBe(200);
    expect(reply.text).toContain('hello');
    const sent = JSON.stringify(model.doStreamCalls[0].prompt);
    expect(sent).toContain('ui__show_screen');
    expect(sent).not.toMatch(/secret.page/i);

    expect((await ask('a', '/api/assistants/chat/')).status).toBe(200);
    expect((await ask('a', '/api/assistants/CHAT')).status).toBe(429);
    expect((await ask('b')).status).toBe(200);
    expect(model.doStreamCalls).toHaveLength(3);
    expect(JSON.stringify(model.doStreamCalls)).not.toMatch(/secret.page/i);
  });

  it('writes over what was changed, and forgets old conversations', async () => {
    await start();
    await db('assistants').update({ title: 'changed' });
    await db('assistants').insert({
      id: 'other',
      title: 'other',
      definition_json: '{}',
      created_at: '2026-01-01',
      updated_at: '2026-01-01',
    });
    await writeDefinition(db);
    expect(await db('assistants').select('id', 'title')).toEqual([
      { id: 'portal', title: DEFINITION.title },
    ]);

    const now = new Date('2027-03-01T00:00:00Z');
    for (const [id, at] of [
      ['old', '2027-01-29T00:00:00.000Z'],
      ['recent', '2027-01-31T00:00:00.000Z'],
    ]) {
      const times = { created_at: at, updated_at: at };
      await db('threads').insert({
        id,
        assistant_id: 'portal',
        user_ref: 'user:default/a',
        ...times,
      });
      await db('messages').insert({
        id: `${id}-1`,
        thread_id: id,
        role: 'user',
        content_json: '{}',
        created_at: at,
      });
    }
    expect(await deleteOldConversations(db, now)).toBe(1);
    expect(await db('threads').pluck('id')).toEqual(['recent']);
    expect(await db('messages').pluck('id')).toEqual(['recent-1']);
  });
});
