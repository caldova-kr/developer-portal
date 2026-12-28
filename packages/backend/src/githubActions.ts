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
import {
  createTemplateAction,
  scaffolderActionsExtensionPoint,
} from '@backstage/plugin-scaffolder-node';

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

/** Set an Actions variable on a repository of the portal's own organization. */
function createRepoVariableAction(
  org: string,
  credentials: GithubCredentialsProvider,
) {
  return createTemplateAction({
    id: 'portal:repo-variable',
    description: `Sets a GitHub Actions variable on a ${org} repository`,
    schema: {
      input: {
        repo: z => z.string().regex(/^[A-Za-z0-9._-]+$/),
        name: z => z.string().regex(/^[A-Z][A-Z0-9_]*$/),
        value: z => z.string(),
      },
    },
    async handler({ input, logger }) {
      const { headers } = await credentials.getCredentials({
        url: `https://github.com/${org}`,
      });
      const reply = await fetch(
        `https://api.github.com/repos/${org}/${input.repo}/actions/variables`,
        {
          method: 'POST',
          headers: { ...headers, accept: 'application/vnd.github+json' },
          body: JSON.stringify({ name: input.name, value: input.value }),
        },
      );
      // 409: already there, from an earlier attempt of this task
      if (!reply.ok && reply.status !== 409) {
        throw new Error(`GitHub answered ${reply.status} for ${input.name}`);
      }
      logger.info(`${input.name} is set on ${org}/${input.repo}`);
    },
  });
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
          createRepoVariableAction(
            config.getString('organization.name'),
            githubCredentialsProvider,
          ),
        );
      },
    });
  },
});
