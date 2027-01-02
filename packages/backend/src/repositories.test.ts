import { entityEnvelopeSchemaValidator } from '@backstage/catalog-model';
import {
  readReferences,
  readRepositories,
  Repo,
  toComponent,
  toImages,
} from './repositories';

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

describe('repositories', () => {
  it('links a repository to its site and names personal ones after their owner', () => {
    const org = toComponent(
      repo('caldova-kr', 'notes', { has_pages: true }),
      'caldova-kr',
    );
    expect(org.metadata.name).toBe('notes');
    expect(org.spec).toMatchObject({
      type: 'website',
      owner: 'group:default/caldova-kr',
    });
    expect(org.metadata.links?.[0].url).toBe(
      'https://caldova-kr.github.io/notes/',
    );

    const personal = toComponent(repo('someone', 'notes'), 'caldova-kr');
    expect(personal.metadata.name).toBe('someone.notes');
    expect(personal.spec).toMatchObject({
      type: 'repository',
      owner: 'user:default/someone',
    });
  });

  it('does not take a page of another repository for its site', () => {
    const kindOf = (homepage: string, name = 'sample') => {
      const { spec, metadata } = toComponent(
        repo('someone', name, { homepage }),
        'caldova-kr',
      );
      return [spec?.type, metadata.links?.[0].title];
    };
    const guide = 'https://someone.github.io/guide/sample/';
    expect(kindOf(guide)).toEqual([
      'repository',
      'someone.github.io/guide/sample',
    ]);
    expect(kindOf('https://other.github.io/sample/')).toEqual([
      'repository',
      'other.github.io/sample',
    ]);
    expect(kindOf('https://someone.github.io/Sample/')).toEqual([
      'website',
      'someone.github.io/Sample',
    ]);
    expect(kindOf('https://someone.github.io/', 'someone.github.io')).toEqual([
      'website',
      'someone.github.io',
    ]);
    expect(kindOf('https://sample.example/')).toEqual([
      'website',
      'sample.example',
    ]);
    expect(kindOf('https://')).toEqual(['repository', 'GitHub']);
  });

  it('always produces names and tags the catalog accepts', () => {
    const validate = entityEnvelopeSchemaValidator();
    for (const r of [
      repo('caldova-kr', '.github'),
      repo('caldova-kr', `x${'-long'.repeat(25)}`),
      repo('someone', 'a_b.c-', { topics: ['ok', 'bad-'] }),
    ]) {
      const entity = toComponent(r, 'caldova-kr');
      expect(() => validate(entity)).not.toThrow();
      expect(entity.metadata.name).toMatch(
        /^[A-Za-z0-9]([A-Za-z0-9._-]{0,61}[A-Za-z0-9])?$/,
      );
      expect(entity.metadata.tags).not.toContain('bad-');
    }
  });

  it('adds portal-made repositories of members, and gives up on a partial answer', async () => {
    const answers = (incomplete: boolean) => async (path: string) => {
      if (path.startsWith('/orgs/caldova-kr/members'))
        return [{ login: 'someone' }];
      if (path.startsWith('/orgs/caldova-kr/repos'))
        return [repo('caldova-kr', 'notes')];
      expect(decodeURIComponent(path)).toContain(
        'topic:caldova-portal user:someone',
      );
      return {
        incomplete_results: incomplete,
        items: [repo('someone', 'mine')],
      };
    };
    const entities = await readRepositories(answers(false), 'caldova-kr');
    expect(entities.map(e => e.metadata.name)).toEqual([
      'caldova-kr',
      'notes',
      'someone.mine',
    ]);
    expect(entities[0].spec?.members).toEqual(['someone']);
    await expect(readRepositories(answers(true), 'caldova-kr')).rejects.toThrow(
      'incomplete',
    );
  });

  it('takes templates only from the organization, and links what was made with them', async () => {
    const topics = ['backstage-template', 'from-starter'];
    const entities = await readRepositories(
      async path => {
        if (path.includes('/members')) return [{ login: 'someone' }];
        if (path.startsWith('/orgs/'))
          return [
            repo('caldova-kr', 'site-template', { topics }),
            repo('caldova-kr', 'old', { topics, archived: true }),
          ];
        return {
          incomplete_results: false,
          items: [repo('someone', 'mine', { topics })],
        };
      },
      'caldova-kr',
      {
        'site-template': { title: '사이트 템플릿', providesApis: ['data'] },
        mine: { title: 'not for personal repositories' },
      },
    );
    expect(
      entities.filter(e => e.kind === 'Location').map(e => e.spec?.target),
    ).toEqual([
      'https://github.com/caldova-kr/site-template/blob/main/template.yaml',
    ]);
    const mine = entities.find(e => e.metadata.name === 'someone.mine');
    expect(mine?.spec).toMatchObject({
      type: 'repository',
      scaffoldedFrom: 'template:default/starter',
    });
    const template = entities.find(
      e => e.kind === 'Component' && e.metadata.name === 'site-template',
    );
    expect(template?.spec?.providesApis).toEqual(['data']);
    expect(template?.metadata.title).toBe('사이트 템플릿');
    expect(mine?.metadata.title).toBe('someone/mine');
  });

  it('shows the preview image set on GitHub, not the one GitHub makes up', async () => {
    const node = (id: string, custom: boolean) => ({
      id,
      usesCustomOpenGraphImage: custom,
      openGraphImageUrl: `https://images.example/${id}`,
    });
    const reply = {
      data: { nodes: [node('A', true), node('B', false), null] },
    };
    const entities = await readRepositories(
      async path =>
        path.startsWith('/orgs/caldova-kr/repos')
          ? [
              repo('caldova-kr', 'a', { node_id: 'A' }),
              repo('caldova-kr', 'b', { node_id: 'B' }),
            ]
          : [],
      'caldova-kr',
      {},
      async ids => {
        expect(ids).toEqual(['A', 'B']);
        return toImages(reply);
      },
    );
    const imageOf = (name: string) =>
      entities.find(e => e.metadata.name === name)?.metadata.annotations?.[
        'portal.caldova-kr/image'
      ];
    expect(imageOf('a')).toBe('https://images.example/A');
    expect(imageOf('b')).toBeUndefined();
    expect(() => toImages({ errors: [{ message: 'denied' }] })).toThrow(
      'denied',
    );
  });

  it('lists repositories of others as references, without what is gone or private', async () => {
    const missing: string[] = [];
    const entities = await readReferences(
      async path =>
        path === '/repos/Other/tool'
          ? repo('Other', 'tool', {
              node_id: 'T',
              homepage: 'https://t.example',
            })
          : path === '/repos/Other/closed'
          ? repo('Other', 'closed', { private: true })
          : undefined,
      {
        external: [
          { repository: 'Other/closed' },
          {
            repository: 'Other/tool',
            links: [{ url: 'https://t.example/next', title: 'Roadmap' }],
          },
          { repository: 'Other/gone' },
        ],
      },
      async () => new Map([['T', 'https://images.example/T']]),
      name => missing.push(name),
    );
    expect(missing).toEqual(['Other/closed', 'Other/gone']);
    expect(entities.map(e => [e.kind, e.metadata.name])).toEqual([
      ['Group', 'Other'],
      ['Component', 'Other.tool'],
    ]);
    const [group, tool] = entities;
    const validate = entityEnvelopeSchemaValidator();
    entities.forEach(e => expect(() => validate(e)).not.toThrow());
    expect(group.spec?.members).toEqual([]);
    expect(group.metadata.annotations?.['portal.caldova-kr/source']).toBe(
      'external',
    );
    expect(tool.spec).toMatchObject({
      type: 'external',
      owner: 'group:default/Other',
    });
    expect(tool.metadata.links?.map(l => l.title)).toEqual([
      'Roadmap',
      't.example',
      'GitHub',
    ]);
    // What reads GitHub as the visitor stays off
    expect(tool.metadata.annotations).not.toHaveProperty([
      'github.com/project-slug',
    ]);
    expect(tool.metadata.annotations?.['portal.caldova-kr/image']).toBe(
      'https://images.example/T',
    );
    await expect(
      readReferences(
        async () => {
          throw new Error('GitHub answered 500');
        },
        { external: [{ repository: 'Other/tool' }] },
      ),
    ).rejects.toThrow('500');
  });
});
