import { createBackendModule } from '@backstage/backend-plugin-api';
import {
  mockCredentials,
  mockServices,
  startTestBackend,
  TestDatabases,
} from '@backstage/backend-test-utils';
import {
  Entity,
  entityEnvelopeSchemaValidator,
} from '@backstage/catalog-model';
import catalogPlugin from '@backstage/plugin-catalog-backend';
import { catalogProcessingExtensionPoint } from '@backstage/plugin-catalog-node';
import request from 'supertest';
import referencesModule, { References } from './references';
import { Repo, RepositoryProvider, toComponent } from './repositories';

const repo = (
  owner: string,
  name: string,
  extra: Partial<Repo> = {},
): Repo => ({
  name,
  full_name: `${owner}/${name}`,
  html_url: `https://github.com/${owner}/${name}`,
  description: null,
  homepage: null,
  has_pages: false,
  archived: false,
  topics: [],
  created_at: '2026-12-28T00:00:00Z',
  default_branch: 'main',
  owner: { login: owner },
  ...extra,
});

const LISTED = {
  external: [
    {
      repository: 'Other/tool',
      links: [{ url: 'https://t.example/next', title: 'Roadmap' }],
    },
  ],
};
const ME = 'user:default/me';
const free = async () => false;

describe('references', () => {
  const databases = TestDatabases.create({ ids: ['SQLITE_3'] });
  let github: Record<string, Repo>;
  let down: boolean;
  let references: References;

  beforeEach(async () => {
    down = false;
    github = {
      'other/tool': repo('Other', 'tool', {
        node_id: 'T',
        homepage: 'https://t.example',
      }),
      'other/second': repo('Other', 'second'),
      'other/closed': repo('Other', 'closed', { private: true }),
      'other/before': repo('Other', 'second'), // renamed since
      'caldova-kr/notes': repo('caldova-kr', 'notes'),
    };
    references = new References(
      await databases.init('SQLITE_3'),
      async path => {
        if (down) throw new Error('GitHub answered 500');
        return github[path.replace('/repos/', '').toLowerCase()];
      },
      'caldova-kr',
      { warn: () => {} },
      async () => new Map([['T', 'https://images.example/T']]),
    );
    await references.start(LISTED);
  });

  const names = (entities: Entity[]) =>
    entities.map(e => `${e.kind} ${e.metadata.name}`);
  const add = (address: string) =>
    references.add(address, 'microsoft', ME, free);

  it('describes them for the catalog, each with who it belongs to', async () => {
    await references.refresh();
    const entities = await references.entities();
    expect(names(entities)).toEqual(['Group Other', 'Component Other.tool']);
    const validate = entityEnvelopeSchemaValidator();
    entities.forEach(e => expect(() => validate(e)).not.toThrow());
    const [group, tool] = entities;
    expect(group.metadata.annotations).toMatchObject({
      'portal.caldova-kr/source': 'external',
    });
    expect(tool.spec).toMatchObject({
      type: 'external',
      owner: 'group:default/Other',
    });
    expect(tool.metadata.links?.map(l => l.title)).toEqual([
      'Roadmap',
      't.example',
      'GitHub',
    ]);
    expect(tool.metadata.annotations).toMatchObject({
      'portal.caldova-kr/image': 'https://images.example/T',
    });
    // What reads GitHub as the visitor stays off
    expect(tool.metadata.annotations).not.toHaveProperty([
      'github.com/project-slug',
    ]);
  });

  it.each([
    'Other/second',
    'https://github.com/other/second',
    ' github.com/Other/second.git ',
    'https://github.com/Other/second/tree/main/docs?x=1#top',
    'Other/before',
  ])('adds %s by the name it has now', async address => {
    expect(await add(address)).toEqual({ repository: 'Other/second' });
    expect(names(await references.entities())).toContain(
      'Component Other.second',
    );
    expect(await add('other/SECOND')).toEqual({ refusal: 'known' });
  });

  it.each([
    ['nonsense', 'address'],
    ['https://gitlab.com/other/second', 'address'],
    ['https://example.com/github.com/other/second', 'address'],
    ['other/none', 'missing'],
    ['other/closed', 'missing'],
    ['caldova-kr/notes', 'own'],
    ['other/tool', 'known'],
  ])('does not add %s: %s', async (address, refusal) => {
    expect(await add(address)).toEqual({ refusal });
    expect(await references.list()).toHaveLength(1);
  });

  it('does not add one that the catalog would take for another on the list', async () => {
    const long = `${'long-'.repeat(12)}name`;
    github[`other/${long}-one`] = repo('Other', `${long}-one`);
    github[`other/${long}-two`] = repo('Other', `${long}-two`);
    expect(await add(`Other/${long}-one`)).toHaveProperty('repository');
    expect(await add(`Other/${long}-two`)).toEqual({ refusal: 'known' });
  });

  it('takes new links from the config, also for what was added in the portal', async () => {
    await add('Other/second');
    const links = [{ url: 'https://s.example', title: 'Plans' }];
    await references.start({
      external: [{ repository: 'other/second', links }],
    });
    const second = (await references.entities()).find(
      e => e.metadata.name === 'Other.second',
    );
    expect(second?.metadata.links?.[0]).toEqual(links[0]);
    expect(second?.spec?.type).toBe('microsoft');
  });

  it('knows one again that was given another name', async () => {
    await references.refresh();
    github['other/newer'] = repo('Other', 'newer', { node_id: 'T' });
    expect(await add('Other/newer')).toEqual({ refusal: 'known' });
  });

  it('adds one only once, however many ask at the same time', async () => {
    const results = await Promise.all([1, 2, 3].map(() => add('Other/second')));
    expect(results.filter(r => 'refusal' in r)).toHaveLength(2);
  });

  it('takes a removal back as it was, without GitHub', async () => {
    await references.refresh();
    await references.remove('Other/tool');
    down = true;
    expect(await references.restore('other/tool')).toEqual({
      repository: 'Other/tool',
    });
    expect(await references.restore('Other/tool')).toBeUndefined();
    const [, tool] = await references.entities();
    expect(tool.spec?.type).toBe('external');
    expect(tool.metadata.links?.[0].title).toBe('Roadmap');
  });

  it('does not take a name the catalog has from elsewhere', async () => {
    const taken = jest.fn(async () => true);
    expect(await references.add('Other/second', 'external', ME, taken)).toEqual(
      { refusal: 'known' },
    );
    expect(taken).toHaveBeenCalledWith(github['other/second']);
  });

  it('keeps what was taken off the list off it after a restart, and its links for when it returns', async () => {
    expect(await references.remove('other/TOOL')).toBe(true);
    expect(await references.remove('Other/tool')).toBe(false);
    await references.start(LISTED);
    expect(await references.entities()).toEqual([]);

    await add('Other/tool');
    const tool = (await references.entities())[1];
    expect(tool.spec?.type).toBe('microsoft');
    expect(tool.metadata.links?.[0].title).toBe('Roadmap');
  });

  it('goes on with what it knew while GitHub does not answer, and drops what is gone', async () => {
    down = true;
    await expect(references.refresh()).rejects.toThrow('Other/tool'); // nothing is known yet
    expect(await references.entities()).toEqual([]); // and a change to the others does not wait for it
    down = false;
    await references.refresh();
    down = true;
    await references.refresh();
    expect(await references.entities()).toHaveLength(2);

    down = false;
    delete github['other/tool'];
    await references.refresh();
    expect(await references.entities()).toEqual([]);
    expect(await references.list()).toHaveLength(1);
  });

  it('leaves out what has moved into the organization, whose group is not ours to write', async () => {
    github['other/tool'] = repo('caldova-kr', 'tool');
    await references.refresh();
    expect(await references.entities()).toEqual([]);
  });
});

describe('in the catalog', () => {
  const real = global.fetch;
  afterEach(() => {
    global.fetch = real;
  });

  it('has a repository once someone adds it, and not once it is removed', async () => {
    global.fetch = jest.fn(async (input: any, init: any) => {
      const url = String(input.url ?? input);
      if (!url.startsWith('https://api.github.com/')) return real(input, init);
      if (url.endsWith('/graphql'))
        return Response.json({ data: { nodes: [] } });
      const [, owner, name] = /repos\/([^/]+)\/([^/]+)$/.exec(url)!;
      return Response.json(repo(owner, name, { description: 'A tool' }));
    }) as any;
    const log: string[] = [];
    const { server } = await startTestBackend({
      features: [
        catalogPlugin,
        referencesModule,
        createBackendModule({
          pluginId: 'catalog',
          moduleId: 'by-file',
          register: env =>
            env.registerInit({
              deps: { catalog: catalogProcessingExtensionPoint },
              init: async ({ catalog }) => {
                const file = new RepositoryProvider('file');
                catalog.addEntityProvider(file);
                const connect = file.connect.bind(file);
                file.connect = async connection => {
                  await connect(connection);
                  const made = toComponent(repo('By', 'file'), 'caldova-kr');
                  made.metadata.name = 'another-name';
                  await file.apply([made]);
                };
              },
            }),
        }),
        mockServices.auditor.mock({
          createEvent: async ({ eventId }) => ({
            success: async () => void log.push(`${eventId} done`),
            fail: async () => void log.push(`${eventId} failed`),
          }),
        }).factory,
        mockServices.rootConfig.factory({
          data: {
            organization: { name: 'caldova-kr' },
            portal: { references: { ...LISTED, microsoft: [] } },
          },
        }),
      ],
    });
    const call = (method: 'get' | 'post' | 'put' | 'delete', path: string) =>
      request(server)
        [method](`/api/catalog${path}`)
        .set('authorization', mockCredentials.user.header(ME));
    const inCatalog = async (name: string, status: number) => {
      for (let i = 0; i < 100; i++) {
        const path = `/entities/by-name/component/default/${name}`;
        if ((await call('get', path)).status === status) return true;
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      return false;
    };

    const nobody = await request(server)
      .get('/api/catalog/references')
      .set('authorization', mockCredentials.none.header());
    expect(nobody.status).toBe(401);
    const service = await request(server)
      .post('/api/catalog/references')
      .set('authorization', mockCredentials.service.header())
      .send({ address: 'New/one', source: 'microsoft' });
    expect(service.status).toBe(403);

    expect(await inCatalog('another-name', 200)).toBe(true);
    const added = await call('post', '/references').send({
      address: 'New/one',
      source: 'microsoft',
    });
    expect([added.status, added.body]).toEqual([
      201,
      { repository: 'New/one' },
    ]);
    expect(await inCatalog('New.one', 200)).toBe(true);
    const { body } = await call('get', '/references');
    expect(body.sources).toEqual(['external', 'microsoft']);
    const unknown = { address: 'New/two', source: 'made-up' };
    expect((await call('post', '/references').send(unknown)).status).toBe(400);
    expect(body.references[0]).toEqual({
      repository: 'New/one',
      source: 'microsoft',
      addedBy: ME,
      description: 'A tool',
      missing: false,
      entityRef: 'component:default/New.one',
    });

    // One that is registered with a file, by a name of its own
    const file = await call('post', '/references').send({
      address: 'By/file',
      source: 'external',
    });
    expect(file.body).toEqual({ refusal: 'known' });

    const again = await call('post', '/references').send({
      address: 'new/ONE',
      source: 'external',
    });
    expect([again.status, again.body]).toEqual([400, { refusal: 'known' }]);

    expect((await call('delete', '/references/New/one')).status).toBe(204);
    expect(await inCatalog('New.one', 404)).toBe(true);
    expect((await call('delete', '/references/New/one')).status).toBe(404);
    expect((await call('put', '/references/New/one')).status).toBe(200);
    expect(await inCatalog('New.one', 200)).toBe(true);
    expect((await call('put', '/references/New/one')).status).toBe(404);
    expect(await inCatalog('Other.tool', 200)).toBe(true);
    expect(log.filter(entry => entry.startsWith('reference-'))).toEqual([
      'reference-add done',
      'reference-add failed', // by a file
      'reference-add failed', // it was there already
      'reference-remove done',
      'reference-remove failed',
      'reference-restore done',
      'reference-restore failed',
    ]);
  }, 60000);
});
