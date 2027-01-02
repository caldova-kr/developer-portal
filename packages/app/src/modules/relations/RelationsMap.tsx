import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Link, Progress } from '@backstage/core-components';
import {
  useApi,
  useRouteRef,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import {
  catalogGraphApiRef,
  catalogGraphRouteRef,
} from '@backstage/plugin-catalog-graph';
import { catalogApiRef } from '@backstage/plugin-catalog-react';
import { pathOf } from '../entityPage/links';
import { readPages } from '../home/readAll';
import { portalTranslationRef } from '../language';
import { Graph } from './Graph';
import { find, Item, readRelations, Relations } from './relations';
import { useNames } from './useNames';
import './relations.css';

const FIELDS = [
  'kind',
  'metadata.name',
  'metadata.namespace',
  'metadata.title',
  'metadata.annotations', // where it comes from, if not from the organization
  'spec.type',
  'spec.profile.displayName',
  'relations',
];

const Selected = ({
  item,
  relations,
  onSelect,
  onClear,
}: {
  item: Item;
  relations: Relations;
  onSelect: (ref: string) => void;
  onClear: () => void;
}) => {
  const { t } = useTranslationRef(portalTranslationRef);
  const nameOf = useNames();
  const graph = useRouteRef(catalogGraphRouteRef)?.();
  const items = new Map(
    relations.groups.flatMap(group => group.items.map(i => [i.ref, i])),
  );
  const byType = new Map<string, Item[]>();
  relations.around.get(item.ref)?.forEach((types, ref) => {
    for (const type of types) {
      byType.set(type, [...(byType.get(type) ?? []), items.get(ref)!]);
    }
  });
  const query = new URLSearchParams({ 'rootEntityRefs[]': item.ref });
  return (
    <>
      <h2>{item.name}</h2>
      <p className="portal-relations-actions">
        <Link to={pathOf(item.entity)}>{t('graph.open')}</Link>
        {graph && <Link to={`${graph}?${query}`}>{t('graph.focus')}</Link>}
        <button type="button" onClick={onClear}>
          {t('graph.clear')}
        </button>
      </p>
      <dl>
        {[...byType].map(([type, others]) => (
          <div key={type}>
            <dt>
              {nameOf('relations', type)} {others.length}
            </dt>
            {others.map(other => (
              <dd key={other.ref}>
                <button type="button" onClick={() => onSelect(other.ref)}>
                  {other.name}
                </button>
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </>
  );
};

/** Everything that is related, by kind. `background` are relations to list, but not to draw for each item. */
export const RelationsMap = ({ background }: { background: string[] }) => {
  const { t } = useTranslationRef(portalTranslationRef);
  const catalog = useApi(catalogApiRef);
  const { knownRelationPairs } = useApi(catalogGraphApiRef);
  const [read, setRead] = useState<Relations | Error>();
  const [words, setWords] = useState('');
  const [selected, setSelected] = useState<string>();
  const wanted = useDeferredValue(words);

  // Each with its opposite. As text, to read the catalog again only when it says something else.
  const hidden = JSON.stringify([
    ...background,
    ...knownRelationPairs
      .filter(pair => pair.some(type => background.includes(type)))
      .flat(),
  ]);
  useEffect(() => {
    let current = true;
    readPages(catalog, { fields: FIELDS }).then(
      entities =>
        current &&
        setRead(readRelations(entities, new Set(JSON.parse(hidden)))),
      error => current && setRead(error),
    );
    return () => {
      current = false;
    };
  }, [catalog, hidden]);

  const relations = read instanceof Error ? undefined : read;
  const search = useMemo(
    () => relations && find(relations, wanted),
    [relations, wanted],
  );
  if (read instanceof Error) {
    return <p role="alert">{t('home.failed', { message: read.message })}</p>;
  }
  if (!relations) return <Progress />;

  const item = relations.groups
    .flatMap(({ items }) => items)
    .find(({ ref }) => ref === selected);
  const nothing = search && !search.found.size;
  return (
    <div className="portal-relations">
      <div className="portal-relations-top">
        <p role="status">{t(nothing ? 'graph.none' : 'graph.lead')}</p>
        <input
          type="search"
          aria-label={t('graph.find')}
          placeholder={t('graph.find')}
          value={words}
          onChange={event => setWords(event.target.value)}
        />
      </div>
      <div className="portal-relations-body">
        {relations.groups.length ? (
          <Graph
            relations={relations}
            search={nothing ? undefined : search}
            selected={item?.ref}
            onSelect={setSelected}
          />
        ) : (
          <p>{t('graph.empty')}</p>
        )}
        {item && (
          <aside aria-live="polite">
            <Selected
              item={item}
              relations={relations}
              onSelect={setSelected}
              onClear={() => setSelected(undefined)}
            />
          </aside>
        )}
      </div>
    </div>
  );
};
