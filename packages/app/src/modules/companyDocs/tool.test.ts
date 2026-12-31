import {
  configApiRef,
  translationApiRef,
} from '@backstage/frontend-plugin-api';
import { mockApis } from '@backstage/frontend-test-utils';
import { searchCompanyDocs } from './tool';

const client = {
  getActiveAccount: jest.fn((): object | null => null),
  setActiveAccount: jest.fn(),
  acquireTokenSilent: jest.fn(async () => ({ accessToken: 'ms-token' })),
  acquireTokenPopup: jest.fn(async () => ({
    accessToken: 'ms-token',
    account: { username: 'b' },
  })),
};
const mockStart = jest.fn(async () => client);
jest.mock('@azure/msal-browser', () => ({
  BrowserCacheLocation: { MemoryStorage: 'memoryStorage' },
  createStandardPublicClientApplication: () => mockStart(),
}));

const docs = { clientId: 'app', tenantId: 'tenant' };
function setup(confirmed: boolean, companyDocs: object = docs) {
  const apis = new Map<any, any>([
    [configApiRef, mockApis.config({ data: { portal: { companyDocs } } })],
    [translationApiRef, mockApis.translation()],
  ]);
  const confirm = jest.fn(async () => ({ confirmed, typed: '' }));
  const conversation = { internal: false, askedByScreen: false };
  return { apis, confirm, conversation, navigate: jest.fn() } as any;
}

/** Work IQ, as far as the search needs it. */
function workIq(result: object) {
  const asked: Array<{ url: string; authorization: string; body: any }> = [];
  window.fetch = jest.fn(async (url: any, init: any) => {
    if (init.method !== 'POST') return new Response(null, { status: 405 });
    const body = JSON.parse(init.body);
    const authorization = new Headers(init.headers).get('authorization')!;
    asked.push({ url: String(url), authorization, body });
    if (body.id === undefined) return new Response(null, { status: 202 });
    return Response.json({
      jsonrpc: '2.0',
      id: body.id,
      result:
        body.method === 'initialize'
          ? {
              protocolVersion: body.params.protocolVersion,
              capabilities: { tools: {} },
              serverInfo: { name: 'w', version: '1' },
            }
          : result,
    });
  }) as any;
  return asked;
}
const retrieval = (value: object) => ({
  content: [],
  structuredContent: { 'application/vnd.ms-workiq.retrieval': value },
});

describe('search_company_docs', () => {
  const before = window.fetch;
  beforeEach(() => {
    jest.clearAllMocks();
    client.getActiveAccount.mockReturnValue(null);
  });
  afterEach(() => {
    window.fetch = before;
  });

  it('is there only once both settings are', () => {
    const available = (settings: object) =>
      searchCompanyDocs.available!(setup(true, settings).apis);
    expect(available(docs)).toBe(true);
    expect(available({ clientId: 'app' })).toBe(false);
    expect(available({})).toBe(false);
  });

  it('starts the sign-in anew after it could not', async () => {
    workIq(retrieval({ stoppedReason: 'completed', results: [] }));
    mockStart.mockRejectedValueOnce(new Error('offline'));
    const search = () => searchCompanyDocs.handler({ query: 'x' }, setup(true));
    await expect(search()).rejects.toThrow('offline');
    expect(await search()).toEqual({ results: [] });
  });

  it('asks before it signs anyone in, and searches nothing after a no', async () => {
    const asked = workIq(retrieval({ results: [] }));
    expect(
      await searchCompanyDocs.handler({ query: 'x' }, setup(false)),
    ).toEqual({ declined: true });
    expect(client.acquireTokenPopup).not.toHaveBeenCalled();
    expect(asked).toEqual([]);
  });

  it('asks again, naming the search, once a generated screen has spoken', async () => {
    client.getActiveAccount.mockReturnValue({});
    const asked = workIq(retrieval({ results: [] }));
    const ctx = setup(false);
    ctx.conversation.askedByScreen = true;
    expect(await searchCompanyDocs.handler({ query: 'pay' }, ctx)).toEqual({
      declined: true,
    });
    expect(ctx.confirm.mock.calls[0][0].details[0].value).toBe('pay');
    expect(asked).toEqual([]);
    expect(ctx.conversation.internal).toBe(false);
  });

  it('looks in files only, and holds back what is protected', async () => {
    const asked = workIq(
      retrieval({
        stoppedReason: 'completed',
        results: [
          {
            id: 'h1',
            markdown: 'open text',
            webUrl: 'https://c.example/1',
            contentProtection: 'allowed',
            resourceMetadata: { document: { title: 'Plan' } },
          },
          { id: 'h2', markdown: 'SECRET', contentProtection: 'blocked' },
          { id: 'h3', markdown: 'SECRET' },
        ],
      }),
    );
    const ctx = setup(true);
    const answer: any = await searchCompanyDocs.handler({ query: 'plan' }, ctx);
    expect(answer.results).toMatchObject([
      { title: 'Plan', url: 'https://c.example/1', text: 'open text' },
      { title: 'h2', withheld: expect.any(String) },
      { title: 'h3', withheld: expect.any(String) },
    ]);
    expect(ctx.conversation.internal).toBe(true);
    expect(client.setActiveAccount).toHaveBeenCalledWith({ username: 'b' });
    expect(JSON.stringify(answer)).not.toMatch(/SECRET|ms-token/);

    const call = asked.find(({ body }) => body.method === 'tools/call')!;
    expect(call.authorization).toBe('Bearer ms-token');
    expect(call.body.params).toMatchObject({
      name: 'retrieve',
      arguments: {
        query: 'plan',
        capabilities: [{ name: 'OneDriveAndSharePoint' }],
      },
    });
    // The token goes to Work IQ and nowhere else
    expect(new Set(asked.map(({ url }) => new URL(url).origin))).toEqual(
      new Set(['https://workiq.svc.cloud.microsoft']),
    );
  });

  it('does not ask again while signed in, and tells why a search failed', async () => {
    client.getActiveAccount.mockReturnValue({});
    workIq({
      isError: true,
      content: [{ type: 'text', text: 'Blocked by policy' }],
    });
    const ctx = setup(true);
    await expect(
      searchCompanyDocs.handler({ query: 'x' }, ctx),
    ).rejects.toThrow('Blocked by policy');
    expect(ctx.confirm).not.toHaveBeenCalled();
  });

  it('does not pass a search that was cut off for one that found nothing', async () => {
    client.getActiveAccount.mockReturnValue({});
    workIq(retrieval({ stoppedReason: 'cancelled', results: [] }));
    await expect(
      searchCompanyDocs.handler({ query: 'x' }, setup(true)),
    ).rejects.toThrow('cancelled');
  });
});
