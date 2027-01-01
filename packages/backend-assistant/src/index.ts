import { createBackend } from '@backstage/backend-defaults';
import { rootHttpRouterServiceFactory } from '@backstage/backend-defaults/rootHttpRouter';
import { requireFrontDoor } from '@internal/front-door';
import { assistantsLoader } from './assistants';
import { databaseFromEnv, restartWithDatabase } from './database';

// The assistants alone, away from the portal's GitHub App key and its data.
const backend = createBackend();

backend.add(
  rootHttpRouterServiceFactory({
    configure: ({ app, config, logger, applyDefaults }) => {
      app.use(
        requireFrontDoor(
          config.getOptionalString('portal.frontDoorId'),
          logger,
        ),
      );
      applyDefaults();
    },
  }),
);

backend.add(import('@internal/plugin-assistant-backend'));
backend.add(assistantsLoader);

async function main() {
  const database = databaseFromEnv();
  const ready = await database?.isReady();
  await backend.start();
  if (database && !ready) restartWithDatabase(database, console);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
