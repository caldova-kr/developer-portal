import {
  coreServices,
  createBackendPlugin,
} from '@backstage/backend-plugin-api';
import { createFrameRouter } from './frame';

/** The empty page generated screens run in, and the libraries they may use. */
export const screensPlugin = createBackendPlugin({
  pluginId: 'screens',
  register(env) {
    env.registerInit({
      deps: {
        config: coreServices.rootConfig,
        discovery: coreServices.discovery,
        httpRouter: coreServices.httpRouter,
      },
      async init({ config, discovery, httpRouter }) {
        httpRouter.use(
          createFrameRouter({
            baseUrl: await discovery.getExternalBaseUrl('screens'),
            appOrigin: new URL(config.getString('app.baseUrl')).origin,
          }),
        );
        // An iframe and its scripts are loaded without a token. There is nothing in them but libraries.
        httpRouter.addAuthPolicy({ path: '/frame', allow: 'unauthenticated' });
        httpRouter.addAuthPolicy({ path: '/lib', allow: 'unauthenticated' });
      },
    });
  },
});
