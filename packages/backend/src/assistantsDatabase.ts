import type { LoggerService } from '@backstage/backend-plugin-api';
import { Client } from 'pg';

const NAME = 'assistants';

interface Queries {
  query(text: string, values?: unknown[]): Promise<{ rows: any[] }>;
}

/**
 * Makes a database for AI Assistants on the portal's server, with an account that gets into no other. Only the portal
 * can: the server is reachable from inside alone, and the assistants' backend must not have the portal's account.
 */
export async function prepareAssistantsDatabase(db: Queries, password: string) {
  // Names and passwords cannot be parameters of these statements. The server itself does the quoting.
  const run = async (template: string, ...values: string[]) => {
    const places = values.map((_, i) => `, $${i + 2}::text`).join('');
    const { rows } = await db.query(`SELECT format($1${places}) AS sql`, [
      template,
      ...values,
    ]);
    await db.query(rows[0].sql);
  };
  const exists = async (table: string, column: string) =>
    (await db.query(`SELECT 1 FROM ${table} WHERE ${column} = $1`, [NAME])).rows
      .length > 0;

  const verb = (await exists('pg_roles', 'rolname')) ? 'ALTER' : 'CREATE';
  await run(
    `${verb} ROLE %I LOGIN NOCREATEDB NOCREATEROLE CONNECTION LIMIT 10 PASSWORD %L`,
    NAME,
    password,
  );
  if (!(await exists('pg_database', 'datname'))) {
    await run('GRANT %I TO CURRENT_USER', NAME); // to make something for it
    await run('CREATE DATABASE %I OWNER %I', NAME, NAME);
  }
  // Unless told otherwise, PostgreSQL lets every account connect to every database.
  const { rows } = await db.query(
    `SELECT datname FROM pg_database d JOIN pg_roles r ON r.oid = d.datdba
     WHERE (r.rolname = CURRENT_USER OR datname = $1) AND NOT datistemplate`,
    [NAME],
  );
  for (const { datname } of rows) {
    await run('REVOKE CONNECT, TEMPORARY ON DATABASE %I FROM PUBLIC', datname);
  }
}

/** Once the portal runs, when the databases of its plugins are there to be closed. The portal goes on if it fails. */
export async function offerAssistantsDatabase(
  logger: Pick<LoggerService, 'info' | 'warn'>,
  env = process.env,
) {
  const password = env.ASSISTANTS_DB_PASSWORD;
  if (!password || !env.POSTGRES_HOST) return;
  const client = new Client({
    host: env.POSTGRES_HOST,
    port: 5432,
    user: env.POSTGRES_USER,
    password: env.POSTGRES_PASSWORD,
    database: 'postgres',
    ssl: { rejectUnauthorized: true },
    connectionTimeoutMillis: 10_000,
    query_timeout: 30_000,
  });
  client.on('error', () => {});
  try {
    await client.connect();
    await prepareAssistantsDatabase(client, password);
    logger.info('the database of AI Assistants is ready');
  } catch (error) {
    logger.warn(`could not prepare the database of AI Assistants: ${error}`);
  } finally {
    client.end().catch(() => {});
  }
}
