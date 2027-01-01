import { Client } from 'pg';

interface Database {
  /** Whether tables can be made there. */
  isReady(): Promise<boolean>;
}

/** The database AI Assistants keeps conversations in, or undefined where it is not used or is in memory. */
export function databaseFromEnv(env = process.env): Database | undefined {
  if (env.ASSISTANTS_ON !== 'true' || !env.ASSISTANTS_DB_HOST) return undefined;
  return {
    async isReady() {
      const client = new Client({
        host: env.ASSISTANTS_DB_HOST,
        user: 'assistants',
        password: env.ASSISTANTS_DB_PASSWORD,
        database: 'assistants',
        ssl: { rejectUnauthorized: true },
        connectionTimeoutMillis: 3000,
        query_timeout: 3000,
      });
      // Without a listener, a connection that breaks later would end the process.
      client.on('error', () => {});
      try {
        await client.connect();
        // On Azure even the owner of a database may not make tables in its schema `public`. One named like the
        // account comes before that one.
        await client.query(
          'CREATE SCHEMA IF NOT EXISTS AUTHORIZATION CURRENT_USER',
        );
        return true;
      } catch {
        return false;
      } finally {
        client.end().catch(() => {});
      }
    },
  };
}

/**
 * AI Assistants gives up for good when it starts without its database, which is off at night and, the first time, not
 * made yet. The assistant of today works without one, so this backend runs anyway, and starts over once it is there.
 */
export function restartWithDatabase(
  database: Database,
  logger: Pick<Console, 'warn'>,
  { every = 10_000, exit = () => process.exit(0) } = {},
) {
  logger.warn('AI Assistants has no database yet: starting over once it does');
  const timer = setInterval(async () => {
    if (!(await database.isReady())) return;
    clearInterval(timer);
    exit();
  }, every);
}
