export const WEEKS = 26;
const WEEK = 7 * 86_400_000;

export type RunState = 'success' | 'warning' | 'danger' | 'info';

/** The names of these are in modules/language. */
export type RunResult =
  | 'running'
  | 'success'
  | 'failed'
  | 'cancelled'
  | 'skipped'
  | 'approval'
  | 'done';

export interface Activity {
  /** Commits to the default branch, a week each, the oldest first. */
  weeks: number[];
  pullRequests: number;
  issues: number;
  languages: Array<{ name: string; color: string; share: number }>;
  run?: { state: RunState; result: RunResult; at: string; url: string };
}

/** GitHub counts each week, so that a busy repository is not cut off at its hundredth commit. */
export function activityQuery(now: number): string {
  const weeks = Array.from({ length: WEEKS }, (_, i) => {
    const until = now - (WEEKS - 1 - i) * WEEK;
    const at = (time: number) => new Date(time).toISOString();
    return `w${i}:history(since:"${at(until - WEEK)}",until:"${at(
      until,
    )}"){totalCount}`;
  });
  return `query($owner:String!,$name:String!){repository(owner:$owner,name:$name){
    issues(states:OPEN){totalCount} pullRequests(states:OPEN){totalCount}
    languages(first:5,orderBy:{field:SIZE,direction:DESC}){totalSize edges{size node{name color}}}
    defaultBranchRef{name target{...on Commit{${weeks.join(' ')}}}}}}`;
}

export function toRun(run: any): Activity['run'] {
  if (!run) return undefined;
  const base = { at: run.updated_at, url: run.html_url };
  if (run.status !== 'completed') {
    return { ...base, state: 'info', result: 'running' };
  }
  switch (run.conclusion) {
    case 'success':
      return { ...base, state: 'success', result: 'success' };
    case 'failure':
    case 'timed_out':
    case 'startup_failure':
      return { ...base, state: 'danger', result: 'failed' };
    case 'cancelled':
      return { ...base, state: 'info', result: 'cancelled' };
    case 'skipped':
      return { ...base, state: 'info', result: 'skipped' };
    case 'action_required':
      return { ...base, state: 'warning', result: 'approval' };
    default:
      return { ...base, state: 'info', result: 'done' };
  }
}

export async function readActivity(
  slug: string,
  token: string,
  now = Date.now(),
): Promise<Activity> {
  const ask = async (path: string, body?: object) => {
    const reply = await fetch(`https://api.github.com${path}`, {
      method: body ? 'POST' : 'GET',
      body: body && JSON.stringify(body),
      headers: {
        authorization: `Bearer ${token}`,
        accept: 'application/vnd.github+json',
      },
    });
    if (!reply.ok) throw new Error(`GitHub answered ${reply.status}`);
    return reply.json();
  };
  const [owner, name] = slug.split('/');
  const { data, errors } = await ask('/graphql', {
    query: activityQuery(now),
    variables: { owner, name },
  });
  const repo = data?.repository;
  // With errors some numbers are missing, and would pass for zero.
  if (!repo || errors) throw new Error(`GitHub does not show all of ${slug}`);
  const branch = repo.defaultBranchRef;
  // Actions can be off, and the rest is worth showing without them.
  const runs = branch
    ? await ask(
        `/repos/${slug}/actions/runs?per_page=1&branch=${encodeURIComponent(
          branch.name,
        )}`,
      ).catch(() => undefined)
    : undefined;
  const { totalSize = 0, edges = [] } = repo.languages ?? {};
  return {
    weeks: Array.from(
      { length: WEEKS },
      (_, i) => branch?.target?.[`w${i}`]?.totalCount ?? 0,
    ),
    pullRequests: repo.pullRequests.totalCount,
    issues: repo.issues.totalCount,
    languages: edges.map((edge: any) => ({
      name: edge.node.name,
      color: edge.node.color ?? '#8b949e',
      share: edge.size / totalSize,
    })),
    run: toRun(runs?.workflow_runs?.[0]),
  };
}
