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
import {
  catalogApiRef,
  useEntityPresentation,
} from '@backstage/plugin-catalog-react';
import { pathOf } from '../entityPage/links';
import { lookOf } from '../entityPage/looks';
import { readPages } from '../home/readAll';
import { portalTranslationRef } from '../language';
import {
  Box,
  curve,
  find,
  Group,
  Item,
  layOut,
  readRelations,
  Relations,
  SIZE,
} from './relations';
import '../entityPage/entityPage.css'; // the colours of the kinds
import './relations.css';

const FIELDS = [
  'kind',
  'metadata.name',
  'metadata.namespace',
  'metadata.title',
  'spec.type',
  'spec.profile.displayName',
  'relations',
];

/** A kind or a relation in the user's words, or as the catalog calls it where there are none. */
function useNames() {
  const { t } = useTranslationRef(portalTranslationRef);
  return (of: 'kinds' | 'relations', name: string) => {
    const key = `graph.${of}.${name}`;
    const said = t(key as 'graph.kinds.component');
    return said === key ? name : said;
  };
}

const Row = ({
  item,
  state,
  selected,
  onSelect,
}: {
  item: Item;
  state?: 'found' | 'away';
  selected: boolean;
  onSelect: () => void;
}) => {
  const { Icon } = useEntityPresentation(item.entity);
  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        className="portal-relations-item"
        data-look={lookOf(item.entity)}
        data-state={state}
        title={item.name}
        onClick={onSelect}
      >
        {Icon && <Icon fontSize="small" />}
        <span>{item.name}</span>
      </button>
    </li>
  );
};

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

/** Everything that is related, by kind. `background` are relations to list, but not to draw. */
export const RelationsMap = ({ background }: { background: string[] }) => {
  const { t } = useTranslationRef(portalTranslationRef);
  const nameOf = useNames();
  const catalog = useApi(catalogApiRef);
  const { knownRelationPairs } = useApi(catalogGraphApiRef);
  const [read, setRead] = useState<Relations | Error>();
  const [words, setWords] = useState('');
  const [selected, setSelected] = useState<string>();
  const [folded, setFolded] = useState<Record<string, boolean>>({});
  const [whole, setWhole] = useState<Record<string, boolean>>({});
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

  const groups = relations.groups
    .map(group => ({
      ...group,
      items: group.items.filter(({ ref }) => !search || search.shown.has(ref)),
    }))
    .filter(({ items }) => items.length);
  const linked = groups.some(({ column }) => column !== undefined);
  // What no line goes to can wait, unless someone is looking for it.
  const isOpen = ({ kind, column }: Group) =>
    !(folded[kind] ?? (linked && column === undefined && !search));
  const map = layOut(groups, isOpen, ({ kind }) => Boolean(whole[kind]));
  const shown = new Set(groups.flatMap(g => g.items.map(({ ref }) => ref)));
  const item = relations.groups
    .flatMap(({ items }) => items)
    .find(({ ref }) => ref === selected);
  const near = item && relations.around.get(item.ref);
  const stateOf = ({ ref }: Item) => {
    if (near && ref !== selected && !near.has(ref)) return 'away';
    return search?.found.has(ref) ? 'found' : undefined;
  };
  // Lines to what is cut or folded end at one point: one of them is enough.
  const paths = new Map<string, boolean>();
  for (const { from, to } of relations.lines) {
    if (!shown.has(from) || !shown.has(to)) continue;
    const d = curve(map.at(from), map.at(to));
    const strong = from === selected || to === selected;
    if (d) paths.set(d, strong || Boolean(paths.get(d)));
  }

  const boxOf = (box: Box) => {
    const id = `portal-relations-${box.kind}`;
    const name = nameOf('kinds', box.kind);
    return (
      <section
        key={box.kind}
        aria-label={name}
        className="portal-relations-box"
        style={{
          left: box.x,
          top: box.y,
          width: SIZE.width,
          height: box.height,
        }}
      >
        <button
          type="button"
          className="portal-relations-head"
          aria-expanded={box.open}
          aria-controls={id}
          style={{ height: SIZE.head }}
          onClick={() => setFolded({ ...folded, [box.kind]: box.open })}
        >
          <span>{name}</span> {box.items.length}
        </button>
        <ul id={id} hidden={!box.open}>
          {box.rows.map(row => (
            <Row
              key={row.ref}
              item={row}
              state={stateOf(row)}
              selected={row.ref === selected}
              onSelect={() =>
                setSelected(row.ref === selected ? undefined : row.ref)
              }
            />
          ))}
          {box.long && (
            <li>
              <button
                type="button"
                className="portal-relations-more"
                onClick={() =>
                  setWhole({ ...whole, [box.kind]: !whole[box.kind] })
                }
              >
                {box.more > 0
                  ? t('diagrams.more', { number: String(box.more) })
                  : t('graph.less')}
              </button>
            </li>
          )}
        </ul>
      </section>
    );
  };

  return (
    <div className="portal-relations">
      <div className="portal-relations-top">
        <p>{t('graph.lead')}</p>
        <input
          type="search"
          aria-label={t('graph.find')}
          placeholder={t('graph.find')}
          value={words}
          onChange={event => setWords(event.target.value)}
        />
      </div>
      <div className="portal-relations-body">
        <div
          className="portal-relations-map"
          role="region"
          aria-label={t('graph.map')}
        >
          {groups.length === 0 && (
            <p role="status">{t(search ? 'graph.none' : 'graph.empty')}</p>
          )}
          {groups.length > 0 && (
            <div style={{ width: map.width, height: map.height }}>
              <svg
                className="portal-relations-lines"
                width={map.width}
                height={map.height}
                aria-hidden
              >
                {[...paths]
                  .sort(([, a], [, b]) => Number(a) - Number(b))
                  .map(([d, strong]) => (
                    <path
                      key={d}
                      d={d}
                      data-state={item && (strong ? 'near' : 'away')}
                    />
                  ))}
              </svg>
              {map.boxes.map(boxOf)}
            </div>
          )}
        </div>
        <aside aria-live="polite">
          {item ? (
            <Selected
              item={item}
              relations={relations}
              onSelect={setSelected}
              onClear={() => setSelected(undefined)}
            />
          ) : (
            <p>{t('graph.hint')}</p>
          )}
        </aside>
      </div>
    </div>
  );
};
