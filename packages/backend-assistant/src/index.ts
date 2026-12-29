import { createBackend } from '@backstage/backend-defaults';
import { rootHttpRouterServiceFactory } from '@backstage/backend-defaults/rootHttpRouter';
import { requireFrontDoor } from '@internal/front-door';

// The assistant alone, away from the portal's GitHub App key and database.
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

backend.start();
