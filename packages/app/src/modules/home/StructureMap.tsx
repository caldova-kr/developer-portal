import {
  Entity,
  parseEntityRef,
  stringifyEntityRef,
} from '@backstage/catalog-model';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { useNavigate } from 'react-router-dom';
import { pathOf } from '../entityPage/links';
import { portalTranslationRef } from '../language';
import { Diagram, elbow, useDiagramColors } from './Diagram';

const COLUMN = 272;
const GAP = 72;
const ROW = 40;
const STEP = 52;
const TOP = 36;
const MAX = 8;

interface Edge {
  from: string;
  to: string;
}

const label = (e: Entity) => e.metadata.title ?? e.metadata.name;

/** The same for the entity itself and for whoever names it: in full, since a name can be in two namespaces. */
export const refOf = (e: Entity) => stringifyEntityRef(e);

/** Which template a repository was made with, and which APIs it provides, as refs. */
export function edgesOf(repos: Entity[]) {
  const named = (by: Entity, defaultKind: string, ref: unknown) => {
    try {
      return [
        stringifyEntityRef(
          parseEntityRef(String(ref), {
            defaultKind,
            defaultNamespace: by.metadata.namespace,
          }),
        ),
      ];
    } catch {
      return []; // written by hand, and not a reference
    }
  };
  return {
    made: repos.flatMap(r =>
      r.spec?.scaffoldedFrom
        ? named(r, 'Template', r.spec.scaffoldedFrom).map(from => ({
            from,
            to: refOf(r),
          }))
        : [],
    ),
    provided: repos.flatMap(r =>
      ((r.spec?.providesApis as string[] | undefined) ?? []).flatMap(api =>
        named(r, 'API', api).map(to => ({ from: refOf(r), to })),
      ),
    ),
  };
}

/**
 * In the order of what they are linked to, so that lines don't cross without need, and the unlinked last, so that
 * cutting a long list drops those.
 */
function pick(items: Entity[], rank: (ref: string) => number) {
  return [...items]
    .sort((a, b) => rank(refOf(a)) - rank(refOf(b)))
    .slice(0, MAX);
}

/** Templates, repositories and APIs as they are in the catalog right now. */
export const StructureMap = ({
  templates,
  repos,
  apis,
}: {
  templates: Entity[];
  repos: Entity[];
  apis: Entity[];
}) => {
  const { t } = useTranslationRef(portalTranslationRef);
  const color = useDiagramColors();
  const navigate = useNavigate();
  const id = 'portal-structure';
  const { made, provided } = edgesOf(repos);
  const row = (list: Entity[], ref?: string) => {
    const i = list.findIndex(e => refOf(e) === ref);
    return i < 0 ? Infinity : i;
  };
  const shownTemplates = pick(templates, ref =>
    made.some(e => e.from === ref) ? 0 : 1,
  );
  const shownRepos = pick(repos, ref =>
    Math.min(
      row(shownTemplates, made.find(e => e.to === ref)?.from),
      provided.some(e => e.from === ref) ? MAX : MAX + 1,
    ),
  );
  const shownApis = pick(apis, ref =>
    Math.min(row(shownRepos, provided.find(e => e.to === ref)?.from), MAX),
  );
  const columns = [
    {
      title: t('diagrams.templates'),
      path: 'template',
      all: templates,
      shown: shownTemplates,
    },
    {
      title: t('diagrams.repositories'),
      path: 'component',
      all: repos,
      shown: shownRepos,
    },
    {
      title: t('diagrams.apis'),
      path: 'api',
      all: apis,
      shown: shownApis,
    },
  ];
  const rows = Math.max(
    1,
    ...columns.map(c => c.shown.length + (c.all.length > MAX ? 1 : 0)),
  );
  const width = COLUMN * 3 + GAP * 2;

  const links = (edges: Edge[], left: number) => {
    const visible = edges.filter(
      e =>
        row(columns[left].shown, e.from) < MAX &&
        row(columns[left + 1].shown, e.to) < MAX,
    );
    // Each line gets its own point on the box and its own lane between the columns, so none covers another.
    const port = (edge: Edge, side: 'from' | 'to') => {
      const same = visible.filter(e => e[side] === edge[side]);
      const column = side === 'from' ? left : left + 1;
      return (
        TOP +
        row(columns[column].shown, edge[side]) * STEP +
        (ROW * (same.indexOf(edge) + 1)) / (same.length + 1)
      );
    };
    const x = left * (COLUMN + GAP) + COLUMN;
    return visible.map((edge, i) => (
      <path
        key={`${edge.from}-${edge.to}`}
        d={elbow(
          [x, port(edge, 'from')],
          [x + GAP, port(edge, 'to')],
          x + 12 + ((GAP - 32) * (i + 1)) / (visible.length + 1),
        )}
        fill="none"
        stroke={color.accent}
        strokeWidth={1.5}
        markerEnd={`url(#${id}-accent)`}
      />
    ));
  };

  return (
    <Diagram
      id={id}
      title={t('diagrams.map')}
      description={t('diagrams.mapText', {
        templates: String(templates.length),
        repositories: String(repos.length),
        apis: String(apis.length),
      })}
      width={width}
      height={TOP + rows * STEP}
    >
      {links(made, 0)}
      {links(provided, 1)}
      {columns.map((column, c) => {
        const x = c * (COLUMN + GAP);
        return (
          <g key={column.path}>
            <text
              x={x}
              y={16}
              fontSize={13}
              fontWeight={700}
              fill={color.muted}
            >
              {column.title} {column.all.length}
            </text>
            {column.shown.map((entity, r) => {
              const href = pathOf(entity);
              const text = label(entity);
              return (
                <a
                  key={refOf(entity)}
                  href={href}
                  aria-label={text}
                  onClick={event => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey)
                      return;
                    event.preventDefault();
                    navigate(href);
                  }}
                >
                  <rect
                    x={x + 0.5}
                    y={TOP + r * STEP}
                    width={COLUMN - 1}
                    height={ROW}
                    rx={14}
                    fill={color.paper}
                    stroke={color.rule}
                  />
                  <text
                    x={x + 14}
                    y={TOP + r * STEP + 25}
                    fontSize={13}
                    fontWeight={600}
                    fill={color.ink}
                  >
                    {text.length > 30 ? `${text.slice(0, 29)}…` : text}
                  </text>
                </a>
              );
            })}
            {column.all.length > MAX && (
              <text
                x={x + 14}
                y={TOP + MAX * STEP + 20}
                fontSize={12}
                fill={color.muted}
              >
                {t('diagrams.more', {
                  number: String(column.all.length - MAX),
                })}
              </text>
            )}
          </g>
        );
      })}
    </Diagram>
  );
};
