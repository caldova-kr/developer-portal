import type { Entity } from '@backstage/catalog-model';
import type { CatalogApi } from '@backstage/plugin-catalog-react';

export const PUSHED = 'portal.caldova-kr/pushed-at';

/**
 * Everything the page shows, what changed last first. Sorted here: the catalog leaves out what does not have the field
 * it sorts by, and templates and APIs do not have this one.
 */
export async function readAll(
  catalog: Pick<CatalogApi, 'queryEntities'>,
): Promise<Entity[]> {
  // Not the API definitions, which are long
  const fields = [
    'kind',
    'metadata',
    'spec.type',
    'spec.scaffoldedFrom',
    'spec.providesApis',
  ];
  const filter = { kind: ['Component', 'Template', 'API'] };
  const all: Entity[] = [];
  let cursor: string | undefined;
  do {
    const found = await catalog.queryEntities(
      cursor ? { cursor, fields, limit: 500 } : { filter, fields, limit: 500 },
    );
    all.push(...found.items);
    cursor = found.pageInfo.nextCursor;
  } while (cursor);
  const pushed = (e: Entity) => e.metadata.annotations?.[PUSHED] ?? '';
  return all.sort((a, b) => pushed(b).localeCompare(pushed(a)));
}
