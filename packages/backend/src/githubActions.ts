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
  TemplateAction,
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

const REPO_NAME = /^(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/;

/** owner/name of a repository on github.com, from the clone address GitHub gave for it. */
export function toFullName(remoteUrl: unknown): string | undefined {
  const match =
    /^https:\/\/github\.com\/([A-Za-z0-9-]+)\/([^/?#%]+?)(\.git)?$/.exec(
      String(remoteUrl),
    );
  return match && REPO_NAME.test(match[2])
    ? `${match[1]}/${match[2]}`
    : undefined;
}

/**
 * Notes who a repository was made for. GitHub only knows that the portal's App made it, and deleting one later is up
 * to that person (ownRepositories.ts). Without the note the repository is still fine, so a failure is only logged.
 *
 * What is noted is the repository GitHub says it made. The name in the input comes from whoever wrote the template,
 * and GitHub changes names it does not like: noting that one could give someone a repository that is not theirs.
 */
export function notingCreator<T extends TemplateAction<any, any, any>>(
  action: T,
  note: (made: {
    fullName: string;
    createdBy: string;
    since: number;
  }) => Promise<void>,
): T {
  return {
    ...action,
    handler: async (ctx: Parameters<T['handler']>[0]) => {
      const name = new URL(`https://${ctx.input.repoUrl}`).searchParams.get(
        'repo',
      );
      if (!REPO_NAME.test(name ?? '')) {
        throw new Error(`"${name}" is not a name for a repository`);
      }
      const since = Date.now();
      let remoteUrl: unknown;
      await action.handler({
        ...ctx,
        output: (key: any, value: any) => {
          if (key === 'remoteUrl') remoteUrl = value;
          ctx.output(key, value);
        },
      });
      if (ctx.isDryRun || !ctx.user?.ref) return;
      try {
        const fullName = toFullName(remoteUrl);
        if (!fullName) throw new Error('GitHub gave no address for it');
        await note({ fullName, createdBy: ctx.user.ref, since });
      } catch (error) {
        ctx.logger.warn(`Could not note who made the repository: ${error}`);
      }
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
        auth: coreServices.auth,
        config: coreServices.rootConfig,
        discovery: coreServices.discovery,
      },
      async init({ actions, auth, config, discovery }) {
        const org = config.getString('organization.name');
        const integrations = ScmIntegrations.fromConfig(config);
        const githubCredentialsProvider = ownerCredentials(
          DefaultGithubCredentialsProvider.fromIntegrations(integrations),
        );
        const note = async (made: {
          fullName: string;
          createdBy: string;
          since: number;
        }) => {
          const [owner] = made.fullName.split('/');
          // In a personal account the owner is who made it.
          if (owner.toLowerCase() !== org.toLowerCase()) return;
          const { headers } = await githubCredentialsProvider.getCredentials({
            url: `https://github.com/${org}`,
          });
          const found = await fetch(
            `https://api.github.com/repos/${made.fullName}`,
            { headers: { ...headers, accept: 'application/vnd.github+json' } },
          );
          if (!found.ok) throw new Error(`GitHub answered ${found.status}`);
          const repo = await found.json();
          // A minute for clocks that differ. One that was there before was not made just now.
          if (
            repo.full_name.toLowerCase() !== made.fullName.toLowerCase() ||
            !(Date.parse(repo.created_at) >= made.since - 60_000)
          ) {
            throw new Error(`${made.fullName} was not made just now`);
          }
          const { token } = await auth.getPluginRequestToken({
            onBehalfOf: await auth.getOwnServiceCredentials(),
            targetPluginId: 'repositories',
          });
          const reply = await fetch(
            `${await discovery.getBaseUrl('repositories')}/created`,
            {
              method: 'POST',
              headers: {
                authorization: `Bearer ${token}`,
                'content-type': 'application/json',
              },
              body: JSON.stringify({
                githubId: repo.id,
                fullName: repo.full_name,
                createdBy: made.createdBy,
              }),
            },
          );
          if (!reply.ok) throw new Error(`answered ${reply.status}`);
        };
        actions.addActions(
          notingCreator(
            createPublishGithubAction({
              integrations,
              config,
              githubCredentialsProvider,
            }),
            note,
          ),
          createGithubPagesEnableAction({
            integrations,
            githubCredentialsProvider,
          }),
          createRepoVariableAction(org, githubCredentialsProvider),
        );
      },
    });
  },
});
