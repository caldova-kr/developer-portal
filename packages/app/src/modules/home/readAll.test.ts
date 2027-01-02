import { bySource, PUSHED, readAll } from './readAll';

const entity = (kind: string, name: string, pushed?: string) => ({
  apiVersion: 'backstage.io/v1alpha1',
  kind,
  metadata: { name, annotations: pushed ? { [PUSHED]: pushed } : undefined },
});

it('reads every page, and keeps what was never pushed to', async () => {
  const queryEntities = jest.fn(async (request: any) =>
    request.cursor
      ? {
          items: [entity('Component', 'newest', '2026-12-30T00:00:00Z')],
          totalItems: 3,
          pageInfo: {},
        }
      : {
          items: [
            entity('Template', 'template'),
            entity('Component', 'older', '2026-12-01T00:00:00Z'),
          ],
          totalItems: 3,
          pageInfo: { nextCursor: 'next' },
        },
  );
  const found = await readAll({ queryEntities });
  expect(found.map(e => e.metadata.name)).toEqual([
    'newest',
    'older',
    'template',
  ]);
  // The catalog leaves out what does not have a field it sorts by
  expect(queryEntities.mock.calls[0][0]).not.toHaveProperty('orderFields');
});

it('puts repositories of others under where they come from, and ours under none', () => {
  const from = (name: string, source?: string) => ({
    ...entity('Component', name),
    metadata: {
      name,
      annotations: source ? { 'portal.caldova-kr/source': source } : undefined,
    },
  });
  const found = bySource([
    from('backstage', 'external'),
    from('notes'),
    from('AKS', 'microsoft'),
    from('store', 'microsoft'),
  ]);
  expect(found.map(([s, list]) => [s, list.map(e => e.metadata.name)])).toEqual(
    [
      ['microsoft', ['AKS', 'store']],
      ['external', ['backstage']],
    ],
  );
});
