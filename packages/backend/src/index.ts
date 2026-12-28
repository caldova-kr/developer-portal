import { createBackend } from '@backstage/backend-defaults';
import { rootHttpRouterServiceFactory } from '@backstage/backend-defaults/rootHttpRouter';
import { requireFrontDoor } from './frontDoor';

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

backend.add(import('@backstage/plugin-app-backend'));

backend.add(import('@backstage/plugin-auth-backend'));
backend.add(import('@backstage/plugin-auth-backend-module-github-provider'));

backend.add(import('@backstage/plugin-catalog-backend'));
backend.add(import('@backstage/plugin-catalog-backend-module-github-org'));
backend.add(import('./repositories'));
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

backend.add(import('@backstage/plugin-permission-backend'));
backend.add(
  import('@backstage/plugin-permission-backend-module-allow-all-policy'),
);

backend.add(import('@backstage/plugin-search-backend'));
backend.add(import('@backstage/plugin-search-backend-module-pg'));
backend.add(import('@backstage/plugin-search-backend-module-catalog'));

// Without signals and notifications, which announcements can do without: see README.
backend.add(import('@backstage-community/plugin-announcements-backend'));
backend.add(
  import('@backstage-community/plugin-search-backend-module-announcements'),
);
backend.add(import('@axis-backstage/plugin-readme-backend'));

backend.start();
