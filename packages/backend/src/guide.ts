import { readFile } from 'node:fs/promises';
import {
  coreServices,
  createBackendModule,
  DatabaseService,
  resolvePackagePath,
} from '@backstage/backend-plugin-api';

const ID = 'portal-guide';

type Database = Awaited<ReturnType<DatabaseService['getClient']>>;

/** The first language is the announcement itself. The others stay in its body, and the portal's pages pick one. */
export function readGuide(text: string) {
  const [, head, body] = /^<!--([^]*?)-->([^]*)$/.exec(text.trim()) ?? [];
  const field = (name: string) =>
    new RegExp(`^${name}: *(.+)$`, 'm').exec(head ?? '')?.[1].trim();
  const title = field('title');
  const excerpt = field('excerpt');
  if (!title || !excerpt) throw new Error('The guide has no title or excerpt');
  return { title, excerpt, body: body.trim() };
}

/**
 * Puts the guide among the announcements as it is in this repository. What is not in it is left alone: someone who
 * takes it down, or gives it a category, does not find that undone by the next deployment.
 */
export async function publishGuide(
  db: Database,
  guide: ReturnType<typeof readGuide>,
  publisher: string,
  now = new Date(),
) {
  const time = now.toISOString();
  const known = await db('announcements').where({ id: ID }).first();
  if (!known) {
    await db('announcements')
      .insert({
        id: ID,
        ...guide,
        publisher,
        active: true,
        tags: '[]',
        created_at: time,
        updated_at: time,
        start_at: time,
      })
      .onConflict('id')
      .ignore();
  } else if (
    Object.entries(guide).some(([name, value]) => known[name] !== value)
  ) {
    await db('announcements')
      .where({ id: ID })
      .update({ ...guide, updated_at: time });
  }
}

export default createBackendModule({
  pluginId: 'announcements',
  moduleId: 'guide',
  register({ registerInit }) {
    registerInit({
      deps: {
        config: coreServices.rootConfig,
        database: coreServices.database,
        lifecycle: coreServices.lifecycle,
        logger: coreServices.logger,
      },
      async init({ config, database, lifecycle, logger }) {
        // Modules start before their plugin, which makes the table.
        lifecycle.addStartupHook(async () => {
          try {
            const text = await readFile(
              resolvePackagePath('backend', 'guide.md'),
              'utf8',
            );
            await publishGuide(
              await database.getClient(),
              readGuide(text),
              `group:default/${config.getString('organization.name')}`,
            );
          } catch (error) {
            // The portal works without it.
            logger.error('Could not publish the guide', error as Error);
          }
        });
      },
    });
  },
});
