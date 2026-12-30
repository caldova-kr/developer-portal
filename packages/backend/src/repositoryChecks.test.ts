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

// As ls -p lists them: a name that ends in / is a folder.
const folder = (...names: string[]) =>
  names.map(name => ({
    name: name.replace('/', ''),
    type: name.endsWith('/') ? 'dir' : 'file',
  }));
const files = (some: Partial<RepositoryFiles> = {}): RepositoryFiles => ({
  root: [],
  github: [],
  docs: [],
  ...some,
});
const repo = (name: string, archived = false) => ({
  name,
  full_name: `caldova-kr/${name}`,
  archived,
});

describe('repository checks', () => {
  it('finds the files where GitHub does, and takes nothing else for them', () => {
    const none = {
      hasLicense: false,
      hasCodeowners: false,
      hasDependabot: false,
    };
    expect(toFacts(files())).toEqual(none);
    expect(
      toFacts(
        files({
          root: folder('licenses.json', 'dependabot.yml', 'LICENSE/'),
          github: folder('CODEOWNERS.md', 'dependabot.yml/'),
          docs: folder('CODEOWNERS/'),
        }),
      ),
    ).toEqual(none);
    expect(
      toFacts(
        files({
          root: folder('LICENSE-MIT'),
          github: folder('dependabot.yaml'),
          docs: folder('CODEOWNERS'),
        }),
      ),
    ).toEqual({ hasLicense: true, hasCodeowners: true, hasDependabot: true });
  });

  it('reads the folders there are, and no archived repository', async () => {
    const answers: Record<string, unknown> = {
      '/orgs/caldova-kr/repos?type=public&per_page=100&page=1': [
        repo('notes'),
        repo('empty'),
        repo('old', true),
      ],
      '/repos/caldova-kr/notes/contents/': folder('README.md', '.github/'),
      '/repos/caldova-kr/notes/contents/.github': folder('CODEOWNERS'),
    };
    const get = jest.fn(async (path: string) => answers[path]);
    expect(Object.fromEntries(await readFiles(get, 'caldova-kr'))).toEqual({
      notes: files({
        root: folder('README.md', '.github/'),
        github: folder('CODEOWNERS'),
      }),
      empty: files(),
    });
    expect(get).toHaveBeenCalledTimes(4);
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
    let down = false;
    const github = jest.fn(async (url: string) => {
      if (url.includes('/orgs/')) return Response.json([repo('notes')]);
      return down
        ? new Response('', { status: 502 })
        : Response.json(folder('LICENSE'));
    });
    global.fetch = ((input: any, init: any) =>
      String(input).startsWith('https://api.github.com/')
        ? github(String(input))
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
      down = true;
      expect(await run()).toEqual(expected);
      expect(github).toHaveBeenCalledTimes(4);
    } finally {
      await backend.stop();
      global.fetch = real;
      jest.restoreAllMocks();
    }
  }, 60000);
});
