import {
  mockCredentials,
  mockErrorHandler,
  mockServices,
} from '@backstage/backend-test-utils';
import type { ActionsServiceAction } from '@backstage/backend-plugin-api/alpha';
import { MockLanguageModelV3, simulateReadableStream } from 'ai/test';
import compression from 'compression';
import express from 'express';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { CLOSE, createFrameRouter } from './frame';
import { createLimiter, createRouter } from './router';

const action = (
  id: string,
  attributes: Partial<ActionsServiceAction['attributes']>,
) =>
  ({
    id,
    pluginId: id.split(':')[0],
    name: id.split(':')[1],
    title: id,
    description: 'd',
    schema: {
      input: { type: 'object', properties: { q: { type: 'string' } } },
      output: {},
    },
    attributes: {
      readOnly: false,
      destructive: true,
      idempotent: false,
      ...attributes,
    },
  } as ActionsServiceAction);

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
};
const finish = (reason: 'stop' | 'tool-calls') => ({
  type: 'finish' as const,
  finishReason: { unified: reason, raw: reason },
  usage,
});
const says = (words: string[], delay = 0) => ({
  stream: simulateReadableStream({
    initialDelayInMs: 0,
    chunkDelayInMs: delay,
    chunks: [
      { type: 'stream-start' as const, warnings: [] },
      { type: 'text-start' as const, id: 't' },
      ...words.map(delta => ({ type: 'text-delta' as const, id: 't', delta })),
      { type: 'text-end' as const, id: 't' },
      finish('stop'),
    ],
  }),
});
const calls = (toolName: string) => ({
  stream: simulateReadableStream({
    chunks: [
      { type: 'stream-start' as const, warnings: [] },
      {
        type: 'tool-call' as const,
        toolCallId: 'c1',
        toolName,
        input: '{"q":"x"}',
      },
      finish('tool-calls'),
    ],
  }),
});

describe('assistant router', () => {
  let server: Server | undefined;
  const invoke = jest.fn();
  const actions = {
    invoke,
    list: jest.fn(async () => ({
      actions: [
        action('catalog:query', { readOnly: true, destructive: false }),
        action('catalog:unregister-entity', {}),
        action('catalog:register-entity', { destructive: false }),
        action('scaffolder:execute-template', {}),
        action('scaffolder:dry-run-template', {
          readOnly: true,
          destructive: false,
        }),
      ],
    })),
  };

  async function start(model: MockLanguageModelV3, turnsPerTenMinutes = 100) {
    const app = express();
    app.use(compression() as any); // as Backstage does, for every plugin
    app.use(
      '/api/assistant',
      createRouter({
        actions,
        httpAuth: mockServices.httpAuth({
          defaultCredentials: mockCredentials.none(),
        }),
        logger: mockServices.logger.mock(),
        model,
        organization: 'o',
        basePath: '/copilotkit',
        turnsPerTenMinutes,
      }),
    );
    app.use(mockErrorHandler());
    server = await new Promise<Server>(resolve => {
      const s = app.listen(0, () => resolve(s));
    });
    const base = `http://localhost:${
      (server.address() as AddressInfo).port
    }/api/assistant/copilotkit`;
    return (user: string | undefined, path: string, thread?: string) =>
      fetch(`${base}${path}`, {
        method: thread ? 'POST' : 'GET',
        headers: {
          'content-type': 'application/json',
          accept: 'text/event-stream, application/json',
          ...(user && {
            authorization: mockCredentials.user.header(`user:default/${user}`),
          }),
        },
        body:
          thread &&
          JSON.stringify({
            threadId: thread,
            runId: `r${Math.random()}`,
            messages: [{ id: 'u1', role: 'user', content: 'SECRET-QUESTION' }],
            tools: [],
            context: [],
            state: {},
            forwardedProps: {},
          }),
      });
  }

  beforeEach(() => invoke.mockReset());
  afterEach(async () => {
    server?.closeAllConnections();
    await new Promise(resolve => server?.close(resolve));
  });

  it('keeps conversations to the person who started them', async () => {
    const send = await start(
      new MockLanguageModelV3({
        doStream: async () => says(['SECRET-ANSWER']),
      }),
    );
    const run = '/agent/portal/run';
    const connect = '/agent/portal/connect';
    expect((await send(undefined, run, 'own-1')).status).toBe(401);
    expect(await (await send('alice', run, 'own-1')).text()).toContain(
      'SECRET-ANSWER',
    );
    expect(await (await send('alice', connect, 'own-1')).text()).toContain(
      'SECRET-ANSWER',
    );

    expect(await (await send('bob', connect, 'own-1')).text()).not.toMatch(
      /SECRET/,
    );
    expect((await send('bob', run, 'own-1')).status).toBe(404);
  });

  it('does not let one person stop another’s answer', async () => {
    const send = await start(
      new MockLanguageModelV3({
        doStream: async () => says(['a', 'b', 'c', 'd', 'e', 'END'], 100),
      }),
    );
    const answer = send('alice', '/agent/portal/run', 'stop-1').then(r =>
      r.text(),
    );
    await new Promise(resolve => setTimeout(resolve, 250));
    await send('bob', '/agent/portal/stop/stop-1', 'stop-1');
    expect(await answer).toContain('END');
  });

  it('gives the model read-only actions, used as the person asking', async () => {
    invoke.mockResolvedValue({ output: { found: 'RESULT' } });
    let step = 0;
    const model = new MockLanguageModelV3({
      doStream: async () => (step++ ? says(['done']) : calls('catalog_query')),
    });
    const send = await start(model);
    await (await send('alice', '/agent/portal/run', 'tools-1')).text();

    const offered = model.doStreamCalls[0].tools?.map(t => t.name) ?? [];
    expect(offered).toContain('catalog_query');
    expect(offered.join()).not.toMatch(/register|execute|dry-run/);
    expect(invoke).toHaveBeenCalledWith({
      id: 'catalog:query',
      input: { q: 'x' },
      credentials: expect.objectContaining({
        principal: expect.objectContaining({
          userEntityRef: 'user:default/alice',
        }),
      }),
    });
    expect(JSON.stringify(model.doStreamCalls[1].prompt)).toContain('RESULT');
  });

  it('does nothing when the model names an action it was not given', async () => {
    let step = 0;
    const send = await start(
      new MockLanguageModelV3({
        doStream: async () =>
          step++ ? says(['done']) : calls('catalog_unregister-entity'),
      }),
    );
    await (await send('alice', '/agent/portal/run', 'tools-2')).text();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('streams, though replies are compressed elsewhere', async () => {
    const send = await start(
      new MockLanguageModelV3({
        doStream: async () => says(['one', 'two', 'three', 'four'], 150),
      }),
    );
    const reply = await send('alice', '/agent/portal/run', 'stream-1');
    expect(reply.headers.get('content-encoding')).toBeNull();
    const arrivals: number[] = [];
    for await (const _ of reply.body as any) arrivals.push(Date.now());
    expect(arrivals[arrivals.length - 1] - arrivals[0]).toBeGreaterThan(250);
  });

  it('limits how many turns one person starts', async () => {
    const model = new MockLanguageModelV3({
      doStream: async () => says(['ok']),
    });
    const send = await start(model, 1);
    const run = '/agent/portal/run';
    expect((await send('alice', run, 'limit-1')).status).toBe(200);
    expect((await send('alice', run, 'limit-1')).status).toBe(429);
    expect((await send('bob', run, 'limit-2')).status).toBe(200);

    // Nor another way to the model
    expect(model.doStreamCalls).toHaveLength(2);
    for (const path of [
      `${run}/`,
      '/agent/portal/suggest',
      '/agent/portal/suggest/',
      '//agent/portal/run',
      '/agent/%70ortal/run',
    ]) {
      expect((await send('alice', path, 'limit-3')).status).toBe(404);
    }
    expect((await send('bob', '/threads?agentId=portal')).status).toBe(404);
    expect((await send('bob', '/threads/own-1/messages')).status).toBe(404);
    expect(model.doStreamCalls).toHaveLength(2);

    let now = 0;
    const allowed = createLimiter(1, () => now);
    expect([allowed('a'), allowed('a')]).toEqual([true, false]);
    now = 11 * 60_000;
    expect(allowed('a')).toBe(true);
  });

  it('serves the frame with a policy that lets nothing out', async () => {
    const app = express();
    app.use(
      createFrameRouter({
        baseUrl: 'https://p.example/api/assistant',
        appOrigin: 'https://p.example',
      }),
    );
    server = await new Promise<Server>(resolve => {
      const s = app.listen(0, () => resolve(s));
    });
    const base = `http://localhost:${(server.address() as AddressInfo).port}`;
    const frame = await fetch(`${base}/frame`);
    const policy = frame.headers.get('content-security-policy') ?? '';
    expect(policy).toMatch(/^sandbox allow-scripts;/);
    expect(policy).not.toContain('allow-same-origin');
    expect(policy).toContain("connect-src 'none'");
    expect(policy).toContain('frame-ancestors https://p.example');
    const page = await frame.text();
    // Before the first library, so before anything generated
    expect(page.indexOf(CLOSE)).toBeGreaterThan(0);
    expect(page.indexOf(CLOSE)).toBeLessThan(page.indexOf('/lib/'));
    for (const [, name] of page.matchAll(/\/lib\/([a-z0-9.]+)"/g)) {
      expect((await fetch(`${base}/lib/${name}`)).status).toBe(200);
    }
    expect((await fetch(`${base}/lib/..%2f..%2fpackage.json`)).status).toBe(
      404,
    );
  });
});
