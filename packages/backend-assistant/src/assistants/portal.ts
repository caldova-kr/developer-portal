import {
  coreServices,
  createBackendModule,
  resolvePackagePath,
} from '@backstage/backend-plugin-api';
import { createLimiter } from '@internal/plugin-assistant-backend';
import express from 'express';
import type { Knex } from 'knex';
import { ASSISTANT_ID, DEFINITION } from './definition';

const KEEP_DAYS = 30;

/**
 * Puts the assistant as it is in this repository over the one in the database, and takes away any other. AI Assistants
 * has no setting for that: these are its own tables, so its version is fixed, and the tests here go through its API.
 */
export async function writeDefinition(db: Knex, now = new Date()) {
  // The same as AI Assistants does next. On the very first start the tables are not there yet.
  await db.migrate.latest({
    directory: resolvePackagePath(
      '@drewswiredin/backstage-plugin-assistants-backend',
      'migrations',
    ),
  });
  const { title, ...rest } = DEFINITION;
  const time = now.toISOString();
  const by = { created_by: 'system:code', updated_by: 'system:code' };
  await db.transaction(async trx => {
    await trx('assistants').delete();
    await trx('assistants').insert({
      id: ASSISTANT_ID,
      title,
      definition_json: JSON.stringify(rest),
      ...by,
      created_at: time,
      updated_at: time,
      sort_order: 0,
    });
    await trx('assistants_meta')
      .whereIn('key', ['seeded', 'default_assistant'])
      .delete();
    await trx('assistants_meta').insert([
      { key: 'seeded', value: time },
      { key: 'default_assistant', value: ASSISTANT_ID },
    ]);
  });
}

/** AI Assistants keeps conversations until their owner deletes them. */
export async function deleteOldConversations(
  db: Knex,
  now = new Date(),
): Promise<number> {
  const before = new Date(now.getTime() - KEEP_DAYS * 24 * 60 * 60_000);
  return db.transaction(async trx => {
    const old = trx('threads')
      .select('id')
      .where('updated_at', '<', before.toISOString());
    await trx('messages').whereIn('thread_id', old.clone()).delete();
    return trx('threads').whereIn('id', old).delete<number>();
  });
}

/** What this portal holds AI Assistants to. */
export default createBackendModule({
  pluginId: 'assistants',
  moduleId: 'portal',
  register(env) {
    env.registerInit({
      deps: {
        config: coreServices.rootConfig,
        database: coreServices.database,
        httpAuth: coreServices.httpAuth,
        httpRouter: coreServices.httpRouter,
        logger: coreServices.logger,
        scheduler: coreServices.scheduler,
      },
      // Modules start before their plugin: these tables are written before it reads them, and this route is in front.
      async init({
        config,
        database,
        httpAuth,
        httpRouter,
        logger,
        scheduler,
      }) {
        const db = (await database.getClient()) as unknown as Knex;
        await writeDefinition(db);

        const allowed = createLimiter(
          config.getOptionalNumber('assistant.turnsPerTenMinutes') ?? 120,
        );
        const router = express.Router();
        router.post(
          /^\/chat\/*$/i,
          async (req, res, next) => {
            const { principal } = await httpAuth.credentials(req, {
              allow: ['user'],
            });
            if (allowed(principal.userEntityRef)) {
              next();
              return;
            }
            logger.warn(
              `${principal.userEntityRef} reached the limit of turns`,
            );
            res.status(429).json({
              error: { message: 'Too many questions, try again later' },
            });
          },
          express.json({
            limit:
              config.getOptionalString('assistants.requestBodyLimit') ?? '10mb',
          }),
          (req, _res, next) => {
            // The page someone is on goes to the model only when they allow read_current_page.
            if (req.body && typeof req.body === 'object') delete req.body.page;
            next();
          },
        );
        httpRouter.use(router);

        await scheduler.scheduleTask({
          id: 'delete-old-conversations',
          frequency: { hours: 24 },
          timeout: { minutes: 5 },
          initialDelay: { minutes: 1 },
          fn: async () => {
            const count = await deleteOldConversations(db);
            if (count) logger.info(`deleted ${count} unused conversations`);
          },
        });
      },
    });
  },
});
