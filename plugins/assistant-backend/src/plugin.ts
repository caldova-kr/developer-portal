import {
  coreServices,
  createBackendPlugin,
} from '@backstage/backend-plugin-api';
import { actionsServiceRef } from '@backstage/backend-plugin-api/alpha';
import { createFrameRouter } from '@internal/plugin-screens-backend';
import { modelFromConfig } from './model';
import { createRouter } from './router';

/** The portal's assistant: a CopilotKit runtime whose agent can read what the signed-in person can read. */
export const assistantPlugin = createBackendPlugin({
  pluginId: 'assistant',
  register(env) {
    env.registerInit({
      deps: {
        actions: actionsServiceRef,
        config: coreServices.rootConfig,
        discovery: coreServices.discovery,
        httpAuth: coreServices.httpAuth,
        httpRouter: coreServices.httpRouter,
        logger: coreServices.logger,
      },
      async init({ actions, config, discovery, httpAuth, httpRouter, logger }) {
        // CopilotKit reports usage to its makers unless told not to. It looks before each report.
        process.env.COPILOTKIT_TELEMETRY_DISABLED = 'true';

        const model = modelFromConfig(config);
        if (!model) logger.warn('assistant.endpoint is not set: no model');
        httpRouter.use(
          createFrameRouter({
            baseUrl: await discovery.getExternalBaseUrl('assistant'),
            appOrigin: new URL(config.getString('app.baseUrl')).origin,
          }),
        );
        // An iframe and its scripts are loaded without a token. There is nothing in them but libraries.
        httpRouter.addAuthPolicy({ path: '/frame', allow: 'unauthenticated' });
        httpRouter.addAuthPolicy({ path: '/lib', allow: 'unauthenticated' });
        httpRouter.use(
          createRouter({
            actions,
            httpAuth,
            logger,
            model,
            organization:
              config.getOptionalString('organization.name') ?? '조직',
            basePath: '/copilotkit',
            maxSteps: config.getOptionalNumber('assistant.maxSteps'),
            reasoningEffort: config.getOptionalString(
              'assistant.reasoningEffort',
            ),
            turnsPerTenMinutes: config.getOptionalNumber(
              'assistant.turnsPerTenMinutes',
            ),
          }),
        );
      },
    });
  },
});
