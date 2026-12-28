import {
  GithubActionsClient,
  githubActionsApiRef,
} from '@backstage-community/plugin-github-actions';
import {
  ApiBlueprint,
  configApiRef,
  createFrontendModule,
  githubAuthApiRef,
} from '@backstage/frontend-plugin-api';

// The plugin asks for the `repo` OAuth scope, which would open a second sign-in window. A GitHub App has no scopes:
// what it may do is set on the app itself, so the token from signing in is all there is to get.
export const githubActionsModule = createFrontendModule({
  pluginId: 'github-actions',
  extensions: [
    ApiBlueprint.make({
      params: defineParams =>
        defineParams({
          api: githubActionsApiRef,
          deps: { configApi: configApiRef, github: githubAuthApiRef },
          factory: ({ configApi, github }) =>
            new GithubActionsClient({
              configApi,
              scmAuthApi: {
                getCredentials: async () => {
                  const token = await github.getAccessToken();
                  return {
                    token,
                    headers: { Authorization: `Bearer ${token}` },
                  };
                },
              },
            }),
        }),
    }),
  ],
});
