import { activityQuery, readActivity, toRun, WEEKS } from './activity';

const NOW = Date.parse('2026-12-30T00:00:00Z');

it('asks for weeks that follow each other up to now', () => {
  const spans = [
    ...activityQuery(NOW).matchAll(/since:"([^"]+)",until:"([^"]+)"/g),
  ].map(([, since, until]) => [since, until]);
  expect(spans).toHaveLength(WEEKS);
  expect(spans[WEEKS - 1][1]).toBe('2026-12-30T00:00:00.000Z');
  spans.slice(1).forEach(([since], i) => expect(since).toBe(spans[i][1]));
});

it('tells a run that failed from one that was stopped or goes on', () => {
  const run = (status: string, conclusion: string | null) =>
    toRun({ status, conclusion, updated_at: '', html_url: '' })?.state;
  expect(run('completed', 'success')).toBe('success');
  expect(run('completed', 'timed_out')).toBe('danger');
  expect(run('completed', 'cancelled')).toBe('info');
  expect(run('in_progress', null)).toBe('info');
  expect(run('completed', 'action_required')).toBe('warning');
  expect(toRun(undefined)).toBeUndefined();
});

it('shows an empty repository, and one without Actions', async () => {
  const before = window.fetch;
  const repository = {
    issues: { totalCount: 0 },
    pullRequests: { totalCount: 2 },
    languages: { totalSize: 0, edges: [] },
    defaultBranchRef: null as null | object,
  };
  window.fetch = jest.fn(async (url: any) =>
    String(url).endsWith('/graphql')
      ? Response.json({ data: { repository } })
      : Response.json({}, { status: 404 }),
  ) as any;
  try {
    expect(await readActivity('a/b', 't', NOW)).toMatchObject({
      weeks: Array(WEEKS).fill(0),
      pullRequests: 2,
      languages: [],
    });
    repository.defaultBranchRef = {
      name: 'main',
      target: { w25: { totalCount: 3 } },
    };
    const { weeks, run } = await readActivity('a/b', 't', NOW);
    expect([weeks[24], weeks[25], run]).toEqual([0, 3, undefined]);

    window.fetch = jest.fn(async () =>
      Response.json({ data: { repository }, errors: [{ message: 'x' }] }),
    ) as any;
    await expect(readActivity('a/b', 't', NOW)).rejects.toThrow('a/b');
  } finally {
    window.fetch = before;
  }
});
