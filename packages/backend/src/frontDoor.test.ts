import { requireFrontDoor } from './frontDoor';

function run(
  id: string | undefined,
  path: string,
  header?: string,
  remoteAddress = '100.100.0.5',
  forwardedFor?: string,
) {
  const next = jest.fn();
  const end = jest.fn();
  const status = jest.fn(() => ({ end }));
  const handler = requireFrontDoor(id, { warn: jest.fn() });
  handler(
    {
      path,
      socket: { remoteAddress },
      headers: {
        ...(header && { 'x-azure-fdid': header }),
        ...(forwardedFor && { 'x-forwarded-for': forwardedFor }),
      },
    } as any,
    { status } as any,
    next,
  );
  return next.mock.calls.length ? 'passed' : (status.mock.calls as any)[0][0];
}

describe('requireFrontDoor', () => {
  it('passes only requests forwarded by our profile', () => {
    expect(run('ours', '/', 'ours')).toBe('passed');
    expect(run('ours', '/', 'theirs')).toBe(403);
    expect(run('ours', '/api/catalog/entities')).toBe(403);
  });

  it('lets the platform probe health, and nothing that merely looks like it', () => {
    expect(run('ours', '/.backstage/health/v1/readiness')).toBe('passed');
    expect(run('ours', '/.backstage/health/v1/readiness/../../x')).toBe(403);
    expect(run('ours', '/x/.backstage/health/v1/readiness')).toBe(403);
  });

  it('lets plugins call each other, but not a request forwarded from outside', () => {
    const path = '/api/catalog/entities';
    expect(run('ours', path, undefined, '127.0.0.1')).toBe('passed');
    expect(run('ours', path, undefined, '::ffff:127.0.0.1')).toBe('passed');
    expect(run('ours', path, undefined, '127.0.0.1', '1.2.3.4')).toBe(403);
    expect(run('ours', path, undefined, '100.100.0.5', '127.0.0.1')).toBe(403);
  });

  it('does not start unprotected in production', () => {
    const before = process.env.NODE_ENV;
    (process.env as any).NODE_ENV = 'production';
    try {
      expect(() => requireFrontDoor(undefined, { warn: jest.fn() })).toThrow(
        'required in production',
      );
    } finally {
      (process.env as any).NODE_ENV = before;
    }
  });
});
