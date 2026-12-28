import {
  coreServices,
  createBackendModule,
} from '@backstage/backend-plugin-api';
import {
  DefaultGithubCredentialsProvider,
  GithubCredentialsProvider,
  ScmIntegrations,
} from '@backstage/integration';
import {
  createGithubPagesEnableAction,
  createPublishGithubAction,
} from '@backstage/plugin-scaffolder-backend-module-github';
import { scaffolderActionsExtensionPoint } from '@backstage/plugin-scaffolder-node';

/**
 * Ask for the organization's installation token rather than one repository's.
 *
 * The GitHub App is installed on selected repositories only, so it cannot touch the others. GitHub adds each
 * repository the app creates to that selection, but Backstage refuses a token for a repository that is not on
 * the list it cached, which a new one never is.
 */
export function ownerCredentials(
  provider: GithubCredentialsProvider,
): GithubCredentialsProvider {
  return {
    getCredentials: ({ url }) => {
      const { origin, pathname } = new URL(url);
      return provider.getCredentials({
        url: `${origin}/${pathname.split('/')[1]}`,
      });
    },
  };
}

export default createBackendModule({
  pluginId: 'scaffolder',
  moduleId: 'portal-github-actions',
  register({ registerInit }) {
    registerInit({
      deps: {
        actions: scaffolderActionsExtensionPoint,
        config: coreServices.rootConfig,
      },
      async init({ actions, config }) {
        const integrations = ScmIntegrations.fromConfig(config);
        const githubCredentialsProvider = ownerCredentials(
          DefaultGithubCredentialsProvider.fromIntegrations(integrations),
        );
        actions.addActions(
          createPublishGithubAction({
            integrations,
            config,
            githubCredentialsProvider,
          }),
          createGithubPagesEnableAction({
            integrations,
            githubCredentialsProvider,
          }),
        );
      },
    });
  },
});
