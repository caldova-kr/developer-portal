import { waitForDatabase, wakeOnSignIn } from './database';

const logger = { info: jest.fn(), warn: jest.fn() };

function setup({ ready = false, start = jest.fn(async () => {}) } = {}) {
  const database = { isReady: jest.fn(async () => ready), start };
  let time = 0;
  const handler = wakeOnSignIn(database, logger, () => time);
  const request = async (path: string, method = 'GET') => {
    const next = jest.fn();
    const res: any = { setHeader: jest.fn() };
    for (const name of ['status', 'type', 'send', 'json']) {
      res[name] = jest.fn(() => res);
    }
    await handler({ path, method } as any, res, next);
    return next.mock.calls.length ? 'passed' : res.status.mock.calls[0][0];
  };
  return {
    database,
    request,
    later: (ms: number) => {
      time += ms;
    },
  };
}

const SIGN_IN = '/api/auth/github/start';

describe('wakeOnSignIn', () => {
  it('starts a stopped database once, however often the waiting page asks', async () => {
    const { database, request, later } = setup();
    expect(await request(SIGN_IN)).toBe(200);
    later(5_000);
    expect(await request(SIGN_IN)).toBe(200);
    expect(database.start).toHaveBeenCalledTimes(1);
    later(60_000);
    await request(SIGN_IN);
    expect(database.start).toHaveBeenCalledTimes(2);
  });

  it('leaves the database off for anything but the sign-in button', async () => {
    const { database, request } = setup();
    expect(await request('/api/auth/github/refresh')).toBe(401);
    expect(await request('/')).toBe('passed');
    expect(await request('/api/catalog/entities')).toBe('passed');
    expect(await request(SIGN_IN, 'HEAD')).toBe('passed');
    expect(database.start).not.toHaveBeenCalled();
  });

  it('goes on to GitHub when the database runs', async () => {
    const { database, request } = setup({ ready: true });
    expect(await request(SIGN_IN)).toBe('passed');
    expect(await request('/api/auth/github/refresh')).toBe('passed');
    expect(database.start).not.toHaveBeenCalled();
  });

  it('keeps waiting when Azure refuses, as while the server is still stopping', async () => {
    const start = jest.fn(async () => {
      throw new Error('Azure answered 409');
    });
    expect(await setup({ start }).request(SIGN_IN)).toBe(200);
  });
});

it('waits for the database before the backend starts', async () => {
  const answers = [false, false, true];
  const database = {
    isReady: jest.fn(async () => answers.shift()!),
    start: jest.fn(async () => {}),
  };
  await waitForDatabase(database, logger, { every: 1 });
  expect(database.isReady).toHaveBeenCalledTimes(3);
  expect(database.start).toHaveBeenCalledTimes(1);
});
