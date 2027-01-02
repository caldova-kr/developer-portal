import {
  FocusEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { useEntityPresentation } from '@backstage/plugin-catalog-react';
import AddIcon from '@material-ui/icons/Add';
import FitIcon from '@material-ui/icons/CropFree';
import RemoveIcon from '@material-ui/icons/Remove';
import { select } from 'd3-selection';
import { zoom, zoomIdentity, zoomTransform } from 'd3-zoom';
import { lookOf } from '../entityPage/looks';
import { portalTranslationRef } from '../language';
import {
  bounds,
  find,
  Item,
  Line,
  place,
  Relations,
  ROOM,
  Spot,
  startsFolded,
} from './relations';
import { useNames } from './useNames';
import '../entityPage/entityPage.css'; // the colours of the kinds

type State = 'found' | 'near' | 'away' | undefined;

/** Below this, names are too small to read, and only those that matter are written. */
const FAR = 0.62;

/** What is told about an item, as in relations.css: over the graph where there is room, and else below it. */
const coveredOf = (width: number) => (width < 760 ? 0 : 304);

/** What the keyboard goes to has to be in sight. What the mouse goes to is. */
const byKeyboard = (then: () => void) => (event: FocusEvent) => {
  if (event.target.matches(':focus-visible')) then();
};

/** Moves and scales what is drawn, without drawing it again. */
function useView() {
  const frame = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const [behaviour] = useState(() =>
    zoom<HTMLDivElement, unknown>()
      .scaleExtent([0.08, 2.5])
      .clickDistance(4)
      .on('zoom', ({ transform: { x, y, k } }) => {
        layer.current!.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
        layer.current!.style.setProperty('--zoom', String(k));
        frame.current!.toggleAttribute('data-far', k < FAR);
      }),
  );
  useEffect(() => {
    const on = select(frame.current!);
    on.call(behaviour).on('dblclick.zoom', null);
    return () => {
      on.on('.zoom', null);
    };
  }, [behaviour]);

  /** With `covered`, what is told about an item takes room on the right. */
  const show = useCallback(
    (spots: Spot[], covered = false, closest = 1.15) => {
      const { clientWidth, clientHeight } = frame.current!;
      if (!clientWidth || !clientHeight || !spots.length) return;
      const { left, right, top, bottom } = bounds(spots);
      const free = clientWidth - (covered ? coveredOf(clientWidth) : 0);
      // The names of the groups stand on the upper edge, and the buttons are below.
      const k = Math.min(
        closest,
        (free - 48) / (right - left),
        (clientHeight - 72) / (bottom - top),
      );
      const to = zoomIdentity
        .translate(free / 2, clientHeight / 2 + 4)
        .scale(k)
        .translate(-(left + right) / 2, -(top + bottom) / 2);
      select(frame.current!).call(behaviour.transform, to);
    },
    [behaviour],
  );
  /** Only if some of them are out of sight, or under what is told about one. */
  const reveal = useCallback(
    (spots: Spot[], covered = false) => {
      const { clientWidth, clientHeight } = frame.current!;
      const now = zoomTransform(frame.current!);
      const { left, right, top, bottom } = bounds(spots);
      const inside =
        now.applyX(left) >= 0 &&
        now.applyX(right) <=
          clientWidth - (covered ? coveredOf(clientWidth) : 0) &&
        now.applyY(top) >= 0 &&
        now.applyY(bottom) <= clientHeight;
      if (!inside) show(spots, covered, now.k);
    },
    [show],
  );
  const scale = (by: number) =>
    select(frame.current!).call(behaviour.scaleBy, by);
  return { frame, layer, show, reveal, scale };
}

const Node = ({
  item,
  spot,
  links,
  state,
  selected,
  onSelect,
  onReveal,
}: {
  item: Item;
  spot: Spot;
  links: number;
  state: State;
  selected: boolean;
  onSelect: () => void;
  onReveal: () => void;
}) => {
  const { Icon } = useEntityPresentation(item.entity);
  const size = Math.min(56, 34 + 7 * Math.sqrt(links));
  return (
    <button
      type="button"
      aria-pressed={selected}
      className="portal-relations-item"
      data-look={lookOf(item.entity)}
      data-state={state}
      title={item.name}
      style={{ left: spot.x, top: spot.y, marginTop: -size / 2 }}
      onClick={onSelect}
      onFocus={byKeyboard(onReveal)}
    >
      <span
        className="portal-relations-dot"
        style={{ width: size, height: size }}
      >
        {Icon && <Icon fontSize="small" />}
      </span>
      <span className="portal-relations-name">{item.name}</span>
    </button>
  );
};

/** What is related, as points in groups. Drag to move, turn the wheel to come closer. */
export const Graph = ({
  relations,
  search,
  selected,
  onSelect,
}: {
  relations: Relations;
  search: ReturnType<typeof find>;
  selected?: string;
  onSelect: (ref?: string) => void;
}) => {
  const { t } = useTranslationRef(portalTranslationRef);
  const nameOf = useNames();
  const { frame, layer, show, reveal, scale } = useView();
  const [folded, setFolded] = useState<Record<string, boolean>>({});
  const isWanted = ({ ref }: Item) =>
    ref === selected || Boolean(search?.found.has(ref));
  // As text: the picture changes only when what is open does.
  const open = JSON.stringify(
    relations.groups
      .filter(
        group =>
          !(
            folded[group.kind] ??
            (startsFolded(group, relations) && !group.items.some(isWanted))
          ),
      )
      .map(({ kind }) => kind),
  );
  useEffect(() => {
    // Whoever looks for something in a group wants it open again. Folding it after that is up to them.
    setFolded(before =>
      Object.fromEntries(
        Object.entries(before).filter(
          ([kind, closed]) =>
            !closed ||
            !relations.groups.find(g => g.kind === kind)!.items.some(isWanted),
        ),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [relations, search, selected]);
  const placed = useMemo(() => {
    const kinds = new Set<string>(JSON.parse(open));
    return place(relations, ({ kind }) => kinds.has(kind));
  }, [relations, open]);
  const links = useMemo(() => {
    const count = new Map<string, number>();
    for (const ref of relations.lines.flatMap(({ from, to }) => [from, to])) {
      count.set(ref, (count.get(ref) ?? 0) + 1);
    }
    return count;
  }, [relations]);

  const covered = Boolean(selected);
  const showChosen = () => {
    if (!selected) return;
    const others = relations.around.get(selected)!.keys();
    reveal([selected, ...others].map(placed.at), covered);
  };
  const showAgain = useRef(() => {});
  showAgain.current = () => {
    show(search ? [...search.shown].map(placed.at) : placed.groups, covered);
    showChosen();
  };
  useEffect(() => showAgain.current(), [placed, search]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(showChosen, [selected]);
  useEffect(() => {
    const element = frame.current!;
    // The assistant takes room, and gives it back.
    const observer = new ResizeObserver(() => showAgain.current());
    observer.observe(element);
    const onClick = ({ target }: MouseEvent) => {
      if (!(target as Element).closest('button')) onSelect(undefined);
    };
    element.addEventListener('click', onClick);
    return () => {
      observer.disconnect();
      element.removeEventListener('click', onClick);
    };
  }, [frame, onSelect]);

  const near = selected ? relations.around.get(selected)! : undefined;
  const stateOf = (ref: string): State => {
    if (ref === selected || near?.has(ref)) return 'near';
    if (search?.found.has(ref)) return 'found';
    if (near) return 'away';
    return !search || search.shown.has(ref) ? undefined : 'away';
  };
  const lineOf = (line: Line, a: Spot, b: Spot, state: State, kind: string) =>
    a === b ? null : (
      <line
        key={`${kind} ${line.from} ${line.to}`}
        className={kind}
        data-state={state}
        x1={a.x}
        y1={a.y}
        x2={b.x}
        y2={b.y}
      />
    );
  const quiet = near || search ? 'away' : undefined;

  return (
    <div
      ref={frame}
      role="region"
      aria-label={t('graph.map')}
      className="portal-relations-map"
    >
      <div ref={layer} className="portal-relations-layer">
        {/* Behind the groups: these are between groups, and not any of their items. */}
        <svg className="portal-relations-lines" aria-hidden>
          {relations.ties.map(tie =>
            lineOf(
              tie,
              placed.groupAt(tie.from),
              placed.groupAt(tie.to),
              quiet,
              'tie',
            ),
          )}
        </svg>
        {placed.groups.map(({ kind, x, y, r }) => (
          <div
            key={kind}
            className="portal-relations-circle"
            style={{ left: x - r, top: y - r, width: 2 * r, height: 2 * r }}
          />
        ))}
        <svg className="portal-relations-lines" aria-hidden>
          {relations.lines.map(line =>
            lineOf(
              line,
              placed.at(line.from),
              placed.at(line.to),
              stateOf(line.from) === 'away' || stateOf(line.to) === 'away'
                ? 'away'
                : undefined,
              'line',
            ),
          )}
          {selected &&
            [...near!.keys()].map(to =>
              lineOf(
                { from: selected, to },
                placed.at(selected),
                placed.at(to),
                'near',
                'line',
              ),
            )}
        </svg>
        {placed.groups.map(group => {
          const name = nameOf('kinds', group.kind);
          const top = group.open ? group.y - group.r : group.y;
          return (
            <section key={group.kind} aria-label={name}>
              <button
                type="button"
                className="portal-relations-head"
                aria-expanded={group.open}
                style={{ left: group.x, top }}
                onFocus={byKeyboard(() =>
                  reveal([{ x: group.x, y: top, r: ROOM }], covered),
                )}
                onClick={() =>
                  setFolded({ ...folded, [group.kind]: group.open })
                }
              >
                {name} <b>{group.items.length}</b>
              </button>
              {group.open &&
                group.items.map(item => (
                  <Node
                    key={item.ref}
                    item={item}
                    spot={placed.at(item.ref)}
                    links={links.get(item.ref) ?? 0}
                    state={stateOf(item.ref)}
                    selected={item.ref === selected}
                    onSelect={() =>
                      onSelect(item.ref === selected ? undefined : item.ref)
                    }
                    onReveal={() => reveal([placed.at(item.ref)], covered)}
                  />
                ))}
            </section>
          );
        })}
      </div>
      <div className="portal-relations-view">
        <button
          type="button"
          aria-label={t('graph.zoomIn')}
          title={t('graph.zoomIn')}
          onClick={() => scale(1.4)}
        >
          <AddIcon fontSize="small" />
        </button>
        <button
          type="button"
          aria-label={t('graph.zoomOut')}
          title={t('graph.zoomOut')}
          onClick={() => scale(1 / 1.4)}
        >
          <RemoveIcon fontSize="small" />
        </button>
        <button
          type="button"
          aria-label={t('graph.fit')}
          title={t('graph.fit')}
          onClick={() => show(placed.groups, covered)}
        >
          <FitIcon fontSize="small" />
        </button>
      </div>
    </div>
  );
};
