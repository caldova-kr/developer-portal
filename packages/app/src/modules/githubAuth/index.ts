import { GithubAuth } from '@backstage/core-app-api';
import {
  ApiBlueprint,
  configApiRef,
  createFrontendModule,
  discoveryApiRef,
  githubAuthApiRef,
  oauthRequestApiRef,
} from '@backstage/frontend-plugin-api';

/**
 * GitHub sign-in that ignores the OAuth scopes plugins ask for (`repo`, mostly), which would open a second sign-in
 * window. A GitHub App has no scopes: what its tokens may do is set on the app, so there is only one token to get.
 */
export const githubAuthModule = createFrontendModule({
  pluginId: 'app',
  extensions: [
    ApiBlueprint.make({
      name: 'github-auth',
      params: defineParams =>
        defineParams({
          api: githubAuthApiRef,
          deps: {
            configApi: configApiRef,
            discoveryApi: discoveryApiRef,
            oauthRequestApi: oauthRequestApiRef,
          },
          factory: ({ configApi, discoveryApi, oauthRequestApi }) => {
            const auth = GithubAuth.create({
              configApi,
              discoveryApi,
              oauthRequestApi,
              defaultScopes: ['read:user'],
              environment: configApi.getOptionalString('auth.environment'),
            });
            const getAccessToken = auth.getAccessToken.bind(auth);
            auth.getAccessToken = (_scope, options) =>
              getAccessToken(undefined, options);
            return auth;
          },
        }),
    }),
  ],
});
