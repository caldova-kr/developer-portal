import {
  GithubUrlReader,
  urlReaderFactoriesServiceRef,
} from '@backstage/backend-defaults/urlReader';
import { createServiceFactory } from '@backstage/backend-plugin-api';
import {
  DefaultGithubCredentialsProvider,
  ScmIntegrations,
} from '@backstage/integration';
import { ownerCredentials } from './githubActions';

// Reads files from GitHub as the organization, for the same reason as in githubActions.ts: otherwise the
// template.yaml of a repository made a minute ago cannot be read until the cached repository list expires.
export default createServiceFactory({
  service: urlReaderFactoriesServiceRef,
  deps: {},
  factory:
    () =>
    ({ config, treeResponseFactory }) => {
      const integrations = ScmIntegrations.fromConfig(config);
      const credentialsProvider = ownerCredentials(
        DefaultGithubCredentialsProvider.fromIntegrations(integrations),
      );
      return integrations.github.list().map(integration => ({
        reader: new GithubUrlReader(integration, {
          treeResponseFactory,
          credentialsProvider,
        }),
        predicate: url => url.host === integration.config.host,
      }));
    },
});
