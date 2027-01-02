import { CatalogTable, CatalogTableRow } from '@backstage/plugin-catalog';
import type { TableColumn } from '@backstage/core-components';
import {
  EntityListContextProps,
  EntityRefLink,
  getEntityRelations,
} from '@backstage/plugin-catalog-react';
import { EntityTableColumnTitle } from '@backstage/plugin-catalog-react/alpha';
import Chip from '@material-ui/core/Chip';
import Tooltip from '@material-ui/core/Tooltip';
import './catalog.css';

const TAGS = 2;

/** As many as fit in one line; repositories can have twenty. The others are on the entity's page. */
export const Tags = ({ tags }: { tags: string[] }) => {
  const rest = tags.slice(TAGS);
  return (
    <div className="portal-catalog-tags">
      {tags.slice(0, TAGS).map(tag => (
        <Chip
          key={tag}
          label={tag}
          title={tag}
          size="small"
          variant="outlined"
        />
      ))}
      {rest.length > 0 && (
        <Tooltip title={rest.join(', ')}>
          <span>+{rest.length}</span>
        </Tooltip>
      )}
    </div>
  );
};

const name: TableColumn<CatalogTableRow> = {
  ...CatalogTable.columns.createNameColumn(),
  render: ({ entity }) => (
    <div className="portal-catalog-name">
      <EntityRefLink entityRef={entity} defaultKind={entity.kind} />
      {entity.metadata.description && (
        <p title={entity.metadata.description}>{entity.metadata.description}</p>
      )}
    </div>
  ),
};

const tags: TableColumn<CatalogTableRow> = {
  title: <EntityTableColumnTitle translationKey="tags" />,
  field: 'entity.metadata.tags',
  render: ({ entity }) => <Tags tags={entity.metadata.tags ?? []} />,
};

/**
 * The plugin's own table has a column for everything, and with long tags it is wider than the screen. Here the
 * description is under the name, and a column is there only if something is in it. The lifecycle is that only once it
 * is not the same for all.
 */
export function columnsFor({
  entities,
  filters,
}: Pick<EntityListContextProps, 'entities' | 'filters'>) {
  const { columns } = CatalogTable;
  const has = (test: (e: (typeof entities)[number]) => unknown) =>
    entities.some(e => Boolean(test(e)));
  return [
    // To be found by
    columns.createTitleColumn({ hidden: true }),
    {
      ...columns.createMetadataDescriptionColumn(),
      hidden: true,
      searchable: true,
    },
    name,
    ...(has(e => getEntityRelations(e, 'partOf', { kind: 'system' }).length)
      ? [columns.createSystemColumn()]
      : []),
    ...(has(e => getEntityRelations(e, 'ownedBy').length)
      ? [columns.createOwnerColumn()]
      : []),
    // All the same while there is a filter for it
    ...(!filters.type && has(e => e.spec?.type)
      ? [columns.createSpecTypeColumn()]
      : []),
    ...(new Set(entities.map(e => e.spec?.lifecycle)).size > 1
      ? [columns.createSpecLifecycleColumn()]
      : []),
    ...(has(e => e.spec?.target || e.spec?.targets)
      ? [columns.createSpecTargetsColumn()]
      : []),
    ...(has(e => e.metadata.tags?.length) ? [tags] : []),
  ];
}
