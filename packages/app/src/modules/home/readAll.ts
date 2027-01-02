import type { Entity } from '@backstage/catalog-model';
import type { CatalogApi } from '@backstage/plugin-catalog-react';

type Catalog = Pick<CatalogApi, 'queryEntities'>;

export const PUSHED = 'portal.caldova-kr/pushed-at';

/** Every page of an answer. */
export async function readPages(
  catalog: Catalog,
  query: { fields: string[]; filter?: Record<string, string[]> },
): Promise<Entity[]> {
  const { fields } = query;
  const all: Entity[] = [];
  let cursor: string | undefined;
  do {
    const found = await catalog.queryEntities(
      cursor ? { cursor, fields, limit: 500 } : { ...query, limit: 500 },
    );
    all.push(...found.items);
    cursor = found.pageInfo.nextCursor;
  } while (cursor);
  return all;
}

/**
 * Everything the page shows, what changed last first. Sorted here: the catalog leaves out what does not have the field
 * it sorts by, and templates and APIs do not have this one.
 */
export async function readAll(catalog: Catalog): Promise<Entity[]> {
  // Not the API definitions, which are long
  const fields = [
    'kind',
    'metadata',
    'spec.type',
    'spec.scaffoldedFrom',
    'spec.providesApis',
  ];
  const filter = { kind: ['Component', 'Template', 'API'] };
  const all = await readPages(catalog, { filter, fields });
  const pushed = (e: Entity) => e.metadata.annotations?.[PUSHED] ?? '';
  return all.sort((a, b) => pushed(b).localeCompare(pushed(a)));
}
