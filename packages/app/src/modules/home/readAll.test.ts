import { PUSHED, readAll } from './readAll';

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
