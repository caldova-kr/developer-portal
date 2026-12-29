import type { TemplateAction } from '@backstage/plugin-scaffolder-node';
import { notingCreator, toFullName } from './githubActions';

const action = (handler: (ctx: any) => Promise<void>): TemplateAction => ({
  id: 'a',
  handler,
});

describe('notingCreator', () => {
  const ctx = (extra = {}) =>
    ({
      input: { repoUrl: 'github.com?owner=o&repo=r' },
      user: { ref: 'user:default/alice' },
      logger: { warn: jest.fn() },
      output: jest.fn(),
      ...extra,
    } as any);

  it('notes who a repository was made for, only once it exists', async () => {
    const order: string[] = [];
    const noting = notingCreator(
      action(async c => {
        order.push('made');
        c.output('remoteUrl', 'https://github.com/o/r-as-made.git');
      }),
      async made => void order.push(`${made.createdBy} ${made.fullName}`),
    );
    await noting.handler(ctx());
    expect(order).toEqual(['made', 'user:default/alice o/r-as-made']);
  });

  // GitHub would make "victim-x" of these, while asking GitHub for the name as written finds "victim".
  it.each(['victim%23x', 'victim%3Fx', 'x/../victim', '..', ''])(
    'makes nothing for the name %s',
    async repo => {
      const make = jest.fn();
      const note = jest.fn();
      await expect(
        notingCreator(action(make), note).handler(
          ctx({ input: { repoUrl: `github.com?owner=o&repo=${repo}` } }),
        ),
      ).rejects.toThrow('is not a name');
      expect(make).not.toHaveBeenCalled();
      expect(note).not.toHaveBeenCalled();
    },
  );

  it('takes a name only from a plain address on github.com', () => {
    expect(toFullName('https://github.com/o/r.js.git')).toBe('o/r.js');
    for (const url of [
      undefined,
      'https://github.com/o/victim#x.git',
      'https://github.com/o/a/../victim',
      'https://evil.example/o/r.git',
      'https://github.com/o/..',
    ]) {
      expect(toFullName(url)).toBeUndefined();
    }
  });

  it('notes nothing when making it failed, and survives a failed note', async () => {
    const note = jest.fn().mockRejectedValue(new Error('down'));
    const failing = notingCreator(
      action(async () => {
        throw new Error('exists');
      }),
      note,
    );
    await expect(failing.handler(ctx())).rejects.toThrow('exists');
    expect(note).not.toHaveBeenCalled();

    const context = ctx();
    await notingCreator(
      action(async c => c.output('remoteUrl', 'https://github.com/o/r.git')),
      note,
    ).handler(context);
    expect(context.logger.warn).toHaveBeenCalled();
  });
});
