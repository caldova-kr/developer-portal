import { Entity, stringifyEntityRef } from '@backstage/catalog-model';
import { defaultEntityPresentation } from '@backstage/plugin-catalog-react';
import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
} from 'd3-force';
import { sourceOf } from '../home/readAll';

// Nothing here knows a kind, a relation or an organization by name. All of them are as the catalog has them.

export interface Item {
  ref: string;
  name: string;
  entity: Entity;
}

/** Items of one kind, or from one source outside the organization: both are called a kind here. */
export interface Group {
  kind: string;
  items: Item[];
}

export interface Line {
  from: string;
  to: string;
}

export interface Relations {
  groups: Group[];
  lines: Line[];
  /** Kinds with something in the background between them. */
  ties: Line[];
  /** For every item, what it is related to and how, in its own words: none, where only the other one tells of it. */
  around: Map<string, Map<string, string[]>>;
  /** The group an item is in. */
  kindOf: (ref: string) => string;
}

/** Before the name of a source, which could be that of a kind too. */
export const FROM = 'from:';

/** `background` are relations that nearly everything has: one tie for two kinds, and not a line for each item. */
export function readRelations(
  entities: Entity[],
  background: ReadonlySet<string>,
): Relations {
  const items = new Map<string, Item>();
  for (const entity of entities) {
    const ref = stringifyEntityRef(entity);
    const name = defaultEntityPresentation(entity).primaryTitle;
    items.set(ref, { ref, name, entity });
  }

  const kindOf = (ref: string) => {
    const source = sourceOf(items.get(ref)!.entity);
    return source ? `${FROM}${source}` : ref.slice(0, ref.indexOf(':'));
  };

  const around: Relations['around'] = new Map(
    [...items.keys()].map(ref => [ref, new Map()]),
  );
  const relate = (ref: string, other: string, types: string[]) => {
    const others = around.get(ref)!;
    others.set(other, [...(others.get(other) ?? []), ...types]);
  };
  const lines = new Map<string, Line>();
  const ties = new Map<string, Line>();
  const join = (into: Map<string, Line>, a: string, b: string) => {
    const [from, to] = [a, b].sort();
    into.set(`${from} ${to}`, { from, to });
  };
  for (const [ref, { entity }] of items) {
    for (const { type, targetRef } of entity.relations ?? []) {
      if (targetRef === ref || !items.has(targetRef)) continue;
      relate(ref, targetRef, [type]);
      relate(targetRef, ref, []);
      if (!background.has(type)) join(lines, ref, targetRef);
      else if (kindOf(ref) !== kindOf(targetRef)) {
        join(ties, kindOf(ref), kindOf(targetRef));
      }
    }
  }

  const groups = new Map<string, Item[]>();
  for (const [ref, item] of items) {
    // What has no relations at all has no place among them: the catalog's own bookkeeping, for one.
    if (!around.get(ref)!.size) continue;
    groups.set(kindOf(ref), [...(groups.get(kindOf(ref)) ?? []), item]);
  }
  // In an order of its own: the picture should be the same one whatever order the catalog answers in.
  const sorted = (into: Map<string, Line>) =>
    [...into.keys()].sort().map(key => into.get(key)!);
  return {
    groups: [...groups.keys()].sort().map(kind => ({
      kind,
      items: groups
        .get(kind)!
        .sort(
          (a, b) => a.name.localeCompare(b.name) || (a.ref < b.ref ? -1 : 1),
        ),
    })),
    lines: sorted(lines),
    ties: sorted(ties),
    around,
    kindOf,
  };
}

/** What has the words in its name, and what that is related to. */
export function find({ groups, around }: Relations, words: string) {
  const wanted = words.trim().toLocaleLowerCase();
  const found = new Set<string>();
  const shown = new Set<string>();
  if (!wanted) return undefined;
  for (const { ref, name } of groups.flatMap(({ items }) => items)) {
    if (!`${name} ${ref}`.toLocaleLowerCase().includes(wanted)) continue;
    found.add(ref);
    shown.add(ref);
    around.get(ref)?.forEach((_, other) => shown.add(other));
  }
  return { found, shown };
}

const FEW = 12;

/** Many that no line goes to would only push the others apart. */
export function startsFolded({ items }: Group, { lines }: Relations) {
  const refs = new Set(items.map(({ ref }) => ref));
  return (
    items.length > FEW &&
    !lines.some(({ from, to }) => refs.has(from) || refs.has(to))
  );
}

/** The room an item takes with its name, and a group that is folded. */
export const ROOM = 60;
const FOLDED = 84;
const BETWEEN = 36;

export interface Spot {
  x: number;
  y: number;
  r: number;
}

interface Body extends Spot {
  id: string;
}

/** The circle around others. */
const circleOf = (spots: Spot[]): Spot => {
  const middle = (of: number[]) => (Math.min(...of) + Math.max(...of)) / 2;
  const x = middle(spots.map(spot => spot.x));
  const y = middle(spots.map(spot => spot.y));
  const far = spots.map(spot => Math.hypot(spot.x - x, spot.y - y) + spot.r);
  return { x, y, r: Math.max(...far) + 8 };
};

const settle = (
  bodies: Body[],
  forces: Record<string, any>,
  ticks: number,
): void => {
  const simulation = forceSimulation(bodies).stop();
  for (const [name, force] of Object.entries(forces)) {
    simulation.force(name, force);
  }
  simulation.tick(ticks);
};

/**
 * Where everything goes: kinds that are linked near each other, and in each kind, items on the side of what they are
 * linked to. Nothing in it is by chance, so the same catalog always looks the same.
 */
export function place(
  { groups, lines, ties, kindOf }: Relations,
  isOpen: (group: Group) => boolean,
) {
  const open = groups.filter(isOpen);
  const bodies = groups.map((group, index): Body => {
    const size = ROOM * Math.sqrt(group.items.length / 0.65);
    const r = open.includes(group) ? size : FOLDED;
    // Around the middle, in the shape of the screen
    const angle = (2 * Math.PI * index) / groups.length;
    const [x, y] = [600 * Math.cos(angle), 300 * Math.sin(angle)];
    return { id: group.kind, x, y, r };
  });
  const body = new Map(bodies.map(one => [one.id, one]));
  const links = [
    ...lines.map(({ from, to }) => ({
      source: kindOf(from),
      target: kindOf(to),
      pull: 0.3,
    })),
    ...ties.map(({ from, to }) => ({ source: from, target: to, pull: 0.1 })),
  ].filter(({ source, target }) => source !== target);
  const between = new Map(
    links.reverse().map(link => [`${link.source} ${link.target}`, link]),
  );
  const apart = (gap: number) =>
    forceCollide<Body>(({ r }) => r + gap / 2).iterations(4);
  settle(
    bodies,
    {
      link: forceLink<Body, any>([...between.values()])
        .id(({ id }) => id)
        .distance(({ source, target }) => source.r + target.r + 2 * BETWEEN)
        .strength(({ pull }) => pull),
      push: forceManyBody().strength(-400),
      // Wider than high, as screens are
      x: forceX(0).strength(0.02),
      y: forceY(0).strength(0.2),
      apart: apart(BETWEEN),
    },
    300,
  );

  const spots = new Map<string, Body>();
  for (const { kind, items } of open) {
    const { x, y } = body.get(kind)!;
    items.forEach(({ ref }, index) => {
      const turn = index * Math.PI * (3 - Math.sqrt(5));
      const out = ROOM * Math.sqrt(index);
      const at = { x: x + out * Math.cos(turn), y: y + out * Math.sin(turn) };
      spots.set(ref, { id: ref, r: ROOM, ...at });
    });
  }
  const home = (axis: 'x' | 'y') => (one: Body) =>
    body.get(kindOf(one.id))![axis];
  // To the group, for an item in one that is folded
  const endOf = (ref: string) => spots.get(ref) ?? body.get(kindOf(ref))!;
  const pull = (alpha: number) => {
    for (const { from, to } of lines) {
      const [a, b] = [endOf(from), endOf(to)];
      const far = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const by = 6 * alpha;
      for (const [one, other] of [
        [a, b],
        [b, a],
      ] as any[]) {
        one.vx += (by * (other.x - one.x)) / far;
        one.vy += (by * (other.y - one.y)) / far;
      }
    }
  };
  settle(
    [...spots.values()],
    {
      x: forceX<Body>(home('x')).strength(0.1),
      y: forceY<Body>(home('y')).strength(0.1),
      pull,
      apart: forceCollide<Body>(ROOM).iterations(3),
    },
    250,
  );

  // Now that it is known how wide each group really is, move whole groups until none is over another.
  const circles = groups.map((group): Body => {
    const one = body.get(group.kind)!;
    if (!open.includes(group))
      return { id: one.id, x: one.x, y: one.y, r: one.r };
    return {
      id: group.kind,
      ...circleOf(group.items.map(({ ref }) => spots.get(ref)!)),
    };
  });
  const before = circles.map(({ x, y }) => ({ x, y }));
  settle(circles, { apart: apart(BETWEEN) }, 200);
  const placed = groups.map((group, index) => {
    const { x, y, r } = circles[index];
    for (const { ref } of group.items) {
      const spot = spots.get(ref);
      if (!spot) continue;
      spot.x += x - before[index].x;
      spot.y += y - before[index].y;
    }
    return { ...group, x, y, r, open: open.includes(group) };
  });
  const circle = new Map(placed.map(group => [group.kind, group]));
  return {
    groups: placed,
    /** An item, or the group that stands for it while that is folded. */
    at: (ref: string): Spot => spots.get(ref) ?? circle.get(kindOf(ref))!,
    groupAt: (kind: string): Spot => circle.get(kind)!,
  };
}

export type Placed = ReturnType<typeof place>;

/** Where the name of a group is: on its upper edge, or in the middle when that is all there is to see. */
export const nameAt = ({ open, x, y, r }: Placed['groups'][number]) => ({
  x,
  y: open ? y - r : y,
});

/** The corners of what holds all of them. */
export function bounds(spots: Spot[]) {
  return {
    left: Math.min(...spots.map(({ x, r }) => x - r)),
    right: Math.max(...spots.map(({ x, r }) => x + r)),
    top: Math.min(...spots.map(({ y, r }) => y - r)),
    bottom: Math.max(...spots.map(({ y, r }) => y + r)),
  };
}

/** How wide a name may be, as in relations.css. */
export const WIDEST = 240;
/**
 * How close one can come. Groups are never over each other, which keeps their names at least 120 apart. So this is
 * close enough for any two names, however long, to have room.
 */
export const CLOSEST = 2.5;

export interface Label {
  id: string;
  /** Its middle, and its size: all of them as on the screen. */
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * What a map does with markers that are too close: those that would cover each other become one. That one is larger, and
 * may cover the next, so this goes on until nothing is covered. Only those that were put together are returned.
 */
export function gather(labels: Label[], widest = WIDEST): string[][] {
  const left = labels.map(label => ({ ...label, ids: [label.id] }));
  const covered = () => {
    for (let i = 0; i < left.length; i++) {
      for (let j = i + 1; j < left.length; j++) {
        const [a, b] = [left[i], left[j]];
        if (
          Math.abs(a.x - b.x) < (a.width + b.width) / 2 &&
          Math.abs(a.y - b.y) < (a.height + b.height) / 2
        ) {
          return [i, j];
        }
      }
    }
    return undefined;
  };
  for (let pair = covered(); pair; pair = covered()) {
    const [a] = left.splice(pair[0], 1);
    const [b] = left.splice(pair[1] - 1, 1);
    const ids = [...a.ids, ...b.ids];
    const middle = (axis: 'x' | 'y') =>
      (a[axis] * a.ids.length + b[axis] * b.ids.length) / ids.length;
    left.push({
      ids,
      id: a.id,
      x: middle('x'),
      y: middle('y'),
      width: Math.min(widest, a.width + b.width),
      height: Math.max(a.height, b.height),
    });
  }
  return left.flatMap(({ ids }) => (ids.length > 1 ? [ids.sort()] : []));
}
