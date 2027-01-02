import { Entity, stringifyEntityRef } from '@backstage/catalog-model';
import { defaultEntityPresentation } from '@backstage/plugin-catalog-react';

// Nothing here knows a kind, a relation or an organization by name. All of them are as the catalog has them.

export interface Item {
  ref: string;
  name: string;
  entity: Entity;
}

/** Items of one kind. Kinds that are linked have a column, next to those of the kinds they are linked to. */
export interface Group {
  kind: string;
  column?: number;
  items: Item[];
}

export interface Line {
  from: string;
  to: string;
}

export interface Relations {
  groups: Group[];
  lines: Line[];
  /** For every item, what it is related to and how, in its own words: none, where only the other one tells of it. */
  around: Map<string, Map<string, string[]>>;
}

const kindOf = (ref: string) => ref.slice(0, ref.indexOf(':'));

/** The most linked kind comes first, what it is linked to next to it, and so on: no line has to pass a box. */
function columnsOf(lines: Line[]): Map<string, number> {
  const linked = new Map<string, Map<string, number>>();
  const count = (a: string, b: string) => {
    const of = linked.get(a) ?? new Map<string, number>();
    linked.set(a, of.set(b, (of.get(b) ?? 0) + 1));
  };
  for (const { from, to } of lines) {
    count(kindOf(from), kindOf(to));
    count(kindOf(to), kindOf(from));
  }
  const weight = (kind: string) =>
    [...linked.get(kind)!.values()].reduce((sum, n) => sum + n, 0);
  const byWeight = [...linked.keys()].sort(
    (a, b) => weight(b) - weight(a) || a.localeCompare(b),
  );
  const columns = new Map<string, number>();
  for (const first of byWeight) {
    if (columns.has(first)) continue;
    columns.set(first, 0);
    const queue = [first];
    for (const kind of queue) {
      for (const next of linked.get(kind)!.keys()) {
        if (columns.has(next)) continue;
        columns.set(next, columns.get(kind)! + 1);
        queue.push(next);
      }
    }
  }
  return columns;
}

/** `background` are relations that nearly everything has: known for each item, but not worth a line. */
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

  const around: Relations['around'] = new Map(
    [...items.keys()].map(ref => [ref, new Map()]),
  );
  const relate = (ref: string, other: string, types: string[]) => {
    const others = around.get(ref)!;
    others.set(other, [...(others.get(other) ?? []), ...types]);
  };
  const related = new Set<string>();
  const lines = new Map<string, Line>();
  for (const [ref, { entity }] of items) {
    for (const { type, targetRef } of entity.relations ?? []) {
      if (targetRef === ref || !items.has(targetRef)) continue;
      relate(ref, targetRef, [type]);
      relate(targetRef, ref, []);
      related.add(ref).add(targetRef);
      if (background.has(type)) continue;
      const [from, to] = [ref, targetRef].sort();
      lines.set(`${from} ${to}`, { from, to });
    }
  }

  const columns = columnsOf([...lines.values()]);
  const groups = new Map<string, Group>();
  // What has no relations at all has no place among them: the catalog's own bookkeeping, for one.
  for (const ref of related) {
    const kind = kindOf(ref);
    const group = groups.get(kind) ?? {
      kind,
      column: columns.get(kind),
      items: [],
    };
    group.items.push(items.get(ref)!);
    groups.set(kind, group);
  }

  const ordered = [...groups.values()].sort(
    (a, b) =>
      (a.column ?? Infinity) - (b.column ?? Infinity) ||
      a.kind.localeCompare(b.kind),
  );
  // Next to what they are linked to, so that lines cross less, and the unlinked last, where a long list is cut.
  const places = new Map<string, number>();
  const neighbours = new Map<string, string[]>();
  for (const { from, to } of lines.values()) {
    neighbours.set(from, [...(neighbours.get(from) ?? []), to]);
    neighbours.set(to, [...(neighbours.get(to) ?? []), from]);
  }
  for (const group of ordered) {
    const rank = ({ ref }: Item): [number, string] => {
      const near = neighbours.get(ref) ?? [];
      const placed = near.flatMap(other => places.get(other) ?? []);
      if (placed.length) {
        return [placed.reduce((sum, n) => sum + n, 0) / placed.length, ''];
      }
      return near.length ? [Infinity, [...near].sort()[0]] : [Infinity, '~'];
    };
    const ranks = new Map(group.items.map(item => [item.ref, rank(item)]));
    group.items.sort((a, b) => {
      const [placeA, nearA] = ranks.get(a.ref)!;
      const [placeB, nearB] = ranks.get(b.ref)!;
      if (placeA !== placeB) return placeA - placeB;
      if (nearA !== nearB) return nearA < nearB ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    group.items.forEach(({ ref }, index) => places.set(ref, index));
  }
  return { groups: ordered, lines: [...lines.values()], around };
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

export const SIZE = { width: 300, gap: 120, head: 44, row: 36, below: 24 };
const MAX = 8;
const LOOP = SIZE.gap / 3;

export interface Box extends Group {
  column: number;
  x: number;
  y: number;
  height: number;
  open: boolean;
  /** The items there is room for. */
  rows: Item[];
  more: number;
  /** Whether there are more than fit when it is cut. */
  long: boolean;
}

/** Where everything goes. `at` is where the lines of an item end: at its row, or at what stands for it. */
export function layOut(
  groups: Group[],
  isOpen: (group: Group) => boolean,
  isWhole: (group: Group) => boolean,
) {
  const count = Math.max(2, ...groups.map(({ column = 0 }) => column + 1));
  const bottoms = Array.from({ length: count }, () => 0);
  const points = new Map<string, { column: number; x: number; y: number }>();
  const boxes = groups.map((group): Box => {
    const column = group.column ?? bottoms.indexOf(Math.min(...bottoms));
    const open = isOpen(group);
    const long = group.items.length > MAX;
    const room = long && !isWhole(group) ? MAX : group.items.length;
    const rows = open ? group.items.slice(0, room) : [];
    const more = open ? group.items.length - rows.length : 0;
    const x = column * (SIZE.width + SIZE.gap);
    const y = bottoms[column];
    const lengths = open ? rows.length + (long ? 1 : 0) : 0;
    const height = SIZE.head + lengths * SIZE.row + (open ? 8 : 0);
    group.items.forEach(({ ref }, index) => {
      const row = y + SIZE.head + (Math.min(index, room) + 0.5) * SIZE.row;
      points.set(ref, { column, x, y: open ? row : y + SIZE.head / 2 });
    });
    bottoms[column] = y + height + SIZE.below;
    return { ...group, column, x, y, height, open, rows, more, long };
  });
  return {
    boxes,
    // With room for the lines that leave the last column and come back
    width: count * (SIZE.width + SIZE.gap) - SIZE.gap + LOOP,
    height: Math.max(0, ...bottoms) - SIZE.below,
    at: (ref: string) => points.get(ref)!,
  };
}

/** Between the sides that face each other, or out and back in when both are in one column. */
export function curve(
  a: { column: number; x: number; y: number },
  b: { column: number; x: number; y: number },
): string | undefined {
  if (a.column === b.column) {
    if (a.y === b.y) return undefined; // both are in what is folded
    const side = a.x + SIZE.width;
    const out = side + LOOP;
    return `M ${side} ${a.y} C ${out} ${a.y}, ${out} ${b.y}, ${side} ${b.y}`;
  }
  const [left, right] = a.column < b.column ? [a, b] : [b, a];
  const start = left.x + SIZE.width;
  const middle = (start + right.x) / 2;
  return `M ${start} ${left.y} C ${middle} ${left.y}, ${middle} ${right.y}, ${right.x} ${right.y}`;
}
