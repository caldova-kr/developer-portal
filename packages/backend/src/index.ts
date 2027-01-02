import { createBackend } from '@backstage/backend-defaults';
import { rootHttpRouterServiceFactory } from '@backstage/backend-defaults/rootHttpRouter';
import { requireFrontDoor } from '@internal/front-door';
import { limitAssistant } from './assistantAccess';
import { offerAssistantsDatabase } from './assistantsDatabase';
import { databaseFromEnv, waitForDatabase, wakeOnSignIn } from './database';

const backend = createBackend();
const database = databaseFromEnv();

backend.add(
  rootHttpRouterServiceFactory({
    configure: ({ app, config, logger, applyDefaults }) => {
      app.use(
        requireFrontDoor(
          config.getOptionalString('portal.frontDoorId'),
          logger,
        ),
      );
      app.use(limitAssistant(logger));
      if (database) app.use(wakeOnSignIn(database, logger));
      applyDefaults();
    },
  }),
);

backend.add(import('@backstage/plugin-app-backend'));

backend.add(import('@backstage/plugin-auth-backend'));
backend.add(import('@backstage/plugin-auth-backend-module-github-provider'));

backend.add(import('@backstage/plugin-catalog-backend'));
backend.add(import('@backstage/plugin-catalog-backend-module-github-org'));
backend.add(import('./repositories'));
// Repositories of others, which people add and remove in the portal
backend.add(import('./references'));
backend.add(import('./githubReader'));
// Links a repository to the template it was made with.
backend.add(
  import(
    '@backstage-community/plugin-catalog-backend-module-scaffolder-relation-processor'
  ),
);
backend.add(
  import('@backstage/plugin-catalog-backend-module-scaffolder-entity-model'),
);
backend.add(import('@backstage/plugin-catalog-backend-module-logs'));

backend.add(import('@backstage/plugin-scaffolder-backend'));
// Only the GitHub actions the templates use, instead of the whole GitHub module.
backend.add(import('./githubActions'));
// Who made which repository, and deleting one's own.
backend.add(import('./ownRepositories'));

// Which repositories lack a license, code owners or dependency updates.
backend.add(import('@backstage-community/plugin-tech-insights-backend'));
backend.add(
  import('@backstage-community/plugin-tech-insights-backend-module-jsonfc'),
);
backend.add(import('./repositoryChecks'));

backend.add(import('@backstage/plugin-permission-backend'));
backend.add(import('./permissionPolicy'));

backend.add(import('@backstage/plugin-search-backend'));
backend.add(import('@backstage/plugin-search-backend-module-pg'));
backend.add(import('@backstage/plugin-search-backend-module-catalog'));

// Without signals and notifications, which announcements can do without: see README.
backend.add(import('@backstage-community/plugin-announcements-backend'));
// How to use the portal, from packages/backend/guide.md
backend.add(import('./guide'));
backend.add(
  import('@backstage-community/plugin-search-backend-module-announcements'),
);
backend.add(import('@axis-backstage/plugin-readme-backend'));

async function main() {
  // Before there is a logger
  if (database) await waitForDatabase(database, console);
  await backend.start();
  await offerAssistantsDatabase(console);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
