import type { LoggerService } from '@backstage/backend-plugin-api';
import type { RequestHandler } from 'express';
import { Client } from 'pg';

const SIGN_IN = '/api/auth/github/start';
const REFRESH = '/api/auth/github/refresh';

type Logger = Pick<LoggerService, 'info' | 'warn'>;

export interface Database {
  isReady(): Promise<boolean>;
  /** Asks Azure to start the server, and returns before it has. */
  start(): Promise<void>;
}

/** The server in Azure, or undefined where there is none to start, as on a developer's machine. */
export function databaseFromEnv(env = process.env): Database | undefined {
  const id = env.POSTGRES_ID;
  if (!id) return undefined;
  return {
    async isReady() {
      const client = new Client({
        host: env.POSTGRES_HOST,
        port: 5432,
        user: env.POSTGRES_USER,
        password: env.POSTGRES_PASSWORD,
        database: 'postgres',
        ssl: { rejectUnauthorized: true },
        connectionTimeoutMillis: 3000,
        query_timeout: 3000,
      });
      // Without a listener, a connection that breaks later would end the process.
      client.on('error', () => {});
      try {
        await client.connect();
        await client.query('SELECT 1');
        return true;
      } catch (error: any) {
        return error?.code === '53300'; // too many connections: busy, but running
      } finally {
        client.end().catch(() => {});
      }
    },
    async start() {
      const query = new URLSearchParams({
        resource: 'https://management.azure.com/',
        'api-version': '2019-08-01',
        client_id: env.PORTAL_IDENTITY_CLIENT_ID ?? '',
      });
      const identity = await fetch(`${env.IDENTITY_ENDPOINT}?${query}`, {
        headers: { 'x-identity-header': env.IDENTITY_HEADER ?? '' },
        signal: AbortSignal.timeout(10_000),
      });
      if (!identity.ok) throw new Error(`no token: ${identity.status}`);
      const { access_token: token } = await identity.json();
      const reply = await fetch(
        `https://management.azure.com${id}/start?api-version=2024-08-01`,
        {
          method: 'POST',
          headers: { authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(20_000),
        },
      );
      if (!reply.ok) throw new Error(`Azure answered ${reply.status}`);
    },
  };
}

/** Asks at most once a minute: the page below asks again every few seconds. */
function starter(database: Database, logger: Logger, now = Date.now) {
  let asked = -Infinity;
  return async () => {
    if (now() - asked < 60_000) return;
    asked = now();
    try {
      await database.start();
      logger.info('asked Azure to start the database');
    } catch (error) {
      // Also while it is still stopping or already starting
      logger.warn(`could not ask Azure to start the database: ${error}`);
    }
  };
}

/** Before the backend starts: its plugins need the database, and give up without it. */
export async function waitForDatabase(
  database: Database,
  logger: Logger,
  { every = 5_000, atMost = 8 * 60_000 } = {},
): Promise<void> {
  const start = starter(database, logger);
  const until = Date.now() + atMost;
  while (!(await database.isReady()) && Date.now() < until) {
    await start();
    await new Promise(resolve => setTimeout(resolve, every));
  }
}

const PAGE = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<meta http-equiv="refresh" content="5">
<title>포털 준비 중 · Starting the portal</title>
<style>
:root { color-scheme: light dark; }
body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: light-dark(#f5f8ff, #0e111b); color: light-dark(#121829, #f3f6ff); font: 16px/1.6 'Segoe UI', 'Apple SD Gothic Neo', sans-serif; word-break: keep-all; }
main { max-width: 340px; padding: 32px; text-align: center; }
i { display: block; width: 44px; height: 44px; margin: 0 auto 24px; border: 5px solid #2f8bff; border-right-color: transparent; border-radius: 50%; animation: turn 1.25s linear infinite; }
h1 { margin: 0 0 12px; font-size: 21px; }
p { margin: 0 0 12px; }
div { margin-top: 28px; padding-top: 24px; border-top: 1px solid light-dark(#d5ddee, #2b3350); }
small { color: light-dark(#525d78, #a9b5d0); }
@keyframes turn { to { transform: rotate(1turn); } }
</style>
</head>
<body>
<main role="status">
<i></i>
<h1>데이터베이스를 켜고 있습니다</h1>
<p>보통 1~2분 걸립니다. 준비되면 GitHub 로그인으로 자동으로 넘어갑니다.</p>
<small>이 창을 닫지 마세요. 5분이 지나도 그대로면 포털 관리자에게 알려 주세요.</small>
<div lang="en">
<h1>Starting the database</h1>
<p>This usually takes a minute or two. GitHub sign-in opens by itself when it is ready.</p>
<small>Keep this window open. If nothing changes after 5 minutes, tell the portal’s administrator.</small>
</div>
</main>
</body>
</html>
`;

/**
 * Starts a stopped database when someone presses the sign-in button, and keeps the sign-in window waiting for it.
 *
 * Only that button: a tab left open refreshes its session by itself, and would turn the database on again at night.
 */
export function wakeOnSignIn(
  database: Database,
  logger: Logger,
  now = Date.now,
): RequestHandler {
  const start = starter(database, logger, now);
  let probe: Promise<boolean> | undefined;
  const isReady = () => {
    probe ??= database.isReady().finally(() => {
      probe = undefined;
    });
    return probe;
  };
  return async (req, res, next) => {
    const signIn = req.method === 'GET' && req.path === SIGN_IN;
    if (!signIn && req.path !== REFRESH) {
      next();
      return;
    }
    if (await isReady()) {
      next();
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    if (!signIn) {
      // At once, rather than after the connection pool's timeout: the app then shows the sign-in button.
      res.status(401).json({ error: { name: 'AuthenticationError' } });
      return;
    }
    start(); // reports its own failure; the page need not wait for it
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
    );
    res.status(200).type('html').send(PAGE);
  };
}
