import { entityEnvelopeSchemaValidator } from '@backstage/catalog-model';
import { readRepositories, Repo, toComponent } from './repositories';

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
});
