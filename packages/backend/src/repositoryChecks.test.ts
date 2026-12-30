import { readFileSync } from 'fs';
import { resolve } from 'path';
import techInsightsPlugin from '@backstage-community/plugin-tech-insights-backend';
import ruleChecker from '@backstage-community/plugin-tech-insights-backend-module-jsonfc';
import {
  coreServices,
  createServiceFactory,
} from '@backstage/backend-plugin-api';
import { mockServices, startTestBackend } from '@backstage/backend-test-utils';
import { DefaultGithubCredentialsProvider } from '@backstage/integration';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import request from 'supertest';
import { parse } from 'yaml';
import repositoryChecks, {
  readFiles,
  RepositoryFiles,
  toFacts,
} from './repositoryChecks';

const folder = (...names: string[]) => ({
  // As git lists them: a name that ends in / is a folder.
  entries: names.map(name => ({
    name: name.replace('/', ''),
    type: name.endsWith('/') ? 'tree' : 'blob',
  })),
});
const repository = (
  name: string,
  files: Partial<RepositoryFiles> = {},
): RepositoryFiles => ({
  name,
  isArchived: false,
  root: null,
  github: null,
  docs: null,
  ...files,
});
const answer = (nodes: RepositoryFiles[], endCursor?: string) => ({
  data: {
    organization: {
      repositories: {
        pageInfo: { hasNextPage: Boolean(endCursor), endCursor },
        nodes,
      },
    },
  },
});

describe('repository checks', () => {
  it('finds the files where GitHub does, and nothing in an empty repository', () => {
    const none = {
      hasLicense: false,
      hasCodeowners: false,
      hasDependabot: false,
    };
    expect(toFacts(repository('empty'))).toEqual(none);
    expect(
      toFacts(
        repository('lookalikes', {
          root: folder('licenses.json', 'dependabot.yml'),
          github: folder('CODEOWNERS.md'),
        }),
      ),
    ).toEqual(none);
    expect(
      toFacts(
        repository('folders', {
          root: folder('LICENSE/', 'CODEOWNERS/'),
          github: folder('dependabot.yml/'),
        }),
      ),
    ).toEqual(none);
    expect(
      toFacts(
        repository('all', {
          root: folder('LICENSE-MIT'),
          github: folder('dependabot.yaml'),
          docs: folder('CODEOWNERS'),
        }),
      ),
    ).toEqual({ hasLicense: true, hasCodeowners: true, hasDependabot: true });
  });

  it('reads every page but no archived repository, and refuses half an answer', async () => {
    const ask = jest
      .fn()
      .mockResolvedValueOnce(answer([repository('a')], 'next'))
      .mockResolvedValueOnce(
        answer([repository('b'), { ...repository('old'), isArchived: true }]),
      );
    const found = await readFiles(ask, 'caldova-kr');
    expect(found.map(({ name }) => name)).toEqual(['a', 'b']);
    expect(ask.mock.calls[1][1]).toEqual({ org: 'caldova-kr', after: 'next' });

    await expect(
      readFiles(
        async () => ({ ...answer([]), errors: [{ message: 'timed out' }] }),
        'caldova-kr',
      ),
    ).rejects.toThrow('timed out');
  });

  it('answers the checks in app-config.yaml, and keeps the answers when GitHub fails', async () => {
    const { techInsights, organization } = parse(
      readFileSync(resolve(__dirname, '../../../app-config.yaml'), 'utf8'),
    );
    jest
      .spyOn(DefaultGithubCredentialsProvider, 'fromIntegrations')
      .mockReturnValue({
        getCredentials: async () => ({ headers: {}, type: 'app' }),
      } as any);
    const real = global.fetch;
    const github = jest.fn(async () =>
      Response.json(answer([repository('notes', { root: folder('LICENSE') })])),
    );
    global.fetch = ((input: any, init: any) =>
      String(input).startsWith('https://api.github.com/')
        ? github()
        : real(input, init)) as typeof fetch;
    const scheduler = mockServices.scheduler();
    const backend = await startTestBackend({
      features: [
        techInsightsPlugin,
        ruleChecker,
        repositoryChecks,
        catalogServiceMock.factory({ entities: [] }),
        createServiceFactory({
          service: coreServices.scheduler,
          deps: {},
          factory: () => scheduler,
        }),
        mockServices.rootConfig.factory({
          data: { techInsights, organization },
        }),
      ],
    });
    const run = async () => {
      await scheduler.triggerTask('repositoryFiles');
      const { body } = await request(backend.server)
        .post('/api/tech-insights/checks/run/default/component/notes')
        .send({});
      return Object.fromEntries(
        body.map(({ check, result }: any) => [check.id, result]),
      );
    };
    try {
      const expected = { license: true, codeowners: false, dependabot: false };
      expect(await run()).toEqual(expected);
      github.mockResolvedValue(new Response('', { status: 502 }));
      expect(await run()).toEqual(expected);
      expect(github).toHaveBeenCalledTimes(2);
    } finally {
      await backend.stop();
      global.fetch = real;
      jest.restoreAllMocks();
    }
  }, 60000);
});
