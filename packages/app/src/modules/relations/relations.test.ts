import type { Entity } from '@backstage/catalog-model';
import {
  CLOSEST,
  find,
  gather,
  nameAt,
  place,
  readRelations,
  ROOM,
  startsFolded,
  WIDEST,
} from './relations';

/** Kinds and relations nobody has heard of: the graph has to go by what it is given. */
const entity = (ref: string, ...relations: string[]): Entity => {
  const [, kind, name] = /^(.+):default\/(.+)$/.exec(ref)!;
  return {
    apiVersion: 'v1',
    kind,
    metadata: { name, namespace: 'default' },
    relations: relations.map(relation => {
      const [type, targetRef] = relation.split(' ');
      return { type, targetRef };
    }),
  };
};

const ships = [
  entity('Ship:default/a', 'sailsTo port:default/p', 'paidBy bank:default/b'),
  entity('Ship:default/b', 'paidBy bank:default/b'),
  entity('Ship:default/c', 'sailsTo port:default/q', 'paidBy bank:default/b'),
  entity('Port:default/q', 'reachedBy ship:default/c'),
  entity('Port:default/p', 'reachedBy ship:default/a', 'in sea:default/s'),
  entity('Sea:default/s', 'has port:default/p'),
  entity('Bank:default/b', 'pays ship:default/a', 'pays ship:default/b'),
  entity('Rumour:default/r', 'sailsTo port:default/gone'),
];
const background = new Set(['paidBy', 'pays']);
const all = () => true;

it('groups whatever kinds there are, with a line for each relation and one tie for the background', () => {
  const { groups, lines, ties, around } = readRelations(ships, background);
  expect(
    groups.map(({ kind, items }) => `${kind} ${items.map(i => i.name)}`),
  ).toEqual(['bank b', 'port p,q', 'sea s', 'ship a,b,c']); // the rumour is related to nothing there is
  expect(lines).toHaveLength(3); // each once, though both ends tell of it
  expect(ties).toEqual([{ from: 'bank', to: 'ship' }]);
  expect([...around.get('ship:default/a')!]).toEqual([
    ['port:default/p', ['sailsTo']],
    ['bank:default/b', ['paidBy']],
  ]);
  expect(readRelations(ships, new Set())).toMatchObject({
    lines: { length: 6 },
    ties: [],
  });
});

it('finds by name, with what is related, also where only the other one tells of it', () => {
  const relations = readRelations(
    [...ships, entity('Ship:default/d', 'sailsTo sea:default/s')],
    background,
  );
  expect(find(relations, ' ')).toBeUndefined();
  const { found, shown } = find(relations, 'SEA:')!;
  expect([...found]).toEqual(['sea:default/s']);
  expect([...shown].sort()).toEqual([
    'port:default/p',
    'sea:default/s',
    'ship:default/d',
  ]);
});

describe('the places', () => {
  const many = [
    ...ships,
    ...Array.from({ length: 60 }, (_, i) =>
      entity(
        `Ship:default/s${i}`,
        `sailsTo port:default/${i % 2 ? 'p' : 'q'}`,
        'paidBy bank:default/b',
      ),
    ),
    ...Array.from({ length: 30 }, (_, i) =>
      entity(`Clerk:default/c${i}`, 'paidBy bank:default/b'),
    ),
  ];
  const relations = readRelations(many, background);

  it('has every item in its own group, and no group over another', () => {
    const { groups, at } = place(relations, all);
    for (const { items, x, y, r } of groups) {
      for (const { ref } of items) {
        const spot = at(ref);
        expect(Math.hypot(spot.x - x, spot.y - y) + ROOM).toBeLessThan(r + 1);
      }
    }
    const pairs = groups.flatMap((a, i) =>
      groups.slice(i + 1).map(b => [a, b]),
    );
    for (const [a, b] of pairs) {
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r + b.r);
    }
  });

  it('has room for every name from near by, however long they are and whatever is folded', () => {
    const kinds = relations.groups.map(({ kind }) => kind);
    for (let folded = 0; folded < 2 ** kinds.length; folded++) {
      const { groups } = place(
        relations,
        ({ kind }) => Math.floor(folded / 2 ** kinds.indexOf(kind)) % 2 === 0,
      );
      const names = groups.map(group => {
        const { x, y } = nameAt(group);
        const size = { width: WIDEST, height: 36 };
        return { id: group.kind, x: x * CLOSEST, y: y * CLOSEST, ...size };
      });
      expect(gather(names)).toEqual([]);
    }
  });

  it('is the same picture in whatever order the catalog answers', () => {
    const other = readRelations([...many].reverse(), background);
    expect(place(other, all).groups.map(({ x, y }) => [x, y])).toEqual(
      place(relations, all).groups.map(({ x, y }) => [x, y]),
    );
  });

  it('folds many that no line goes to, and leads lines to a folded group', () => {
    const folded = relations.groups.filter(g => startsFolded(g, relations));
    expect(folded.map(({ kind }) => kind)).toEqual(['clerk']);
    const { at, groupAt } = place(relations, ({ kind }) => kind !== 'ship');
    expect(at('ship:default/a')).toBe(groupAt('ship'));
    expect(at('port:default/p')).not.toBe(groupAt('port'));
  });
});

it('puts names together that would cover each other, and those that one then covers', () => {
  const at = (id: string, x: number, width = 40) => ({
    id,
    x,
    y: 0,
    width,
    height: 20,
  });
  expect(gather([at('a', 0), at('b', 50), at('c', 100)], 200)).toEqual([]);
  // a and b are one at 15 that is 80 wide: now it covers c as well, which neither did.
  const close = [at('a', 0), at('b', 30), at('c', 74), at('d', 200)];
  expect(gather(close, 200)).toEqual([['a', 'b', 'c']]);
  expect(gather(close, 40)).toEqual([['a', 'b']]);
  expect(gather([at('a', 0), { ...at('b', 0), y: 20 }], 200)).toEqual([]);
});

it('keeps what is from elsewhere apart from ours, with who it belongs to', () => {
  const from = (source: string, e: Entity): Entity => ({
    ...e,
    metadata: {
      ...e.metadata,
      annotations: { 'portal.caldova-kr/source': source },
    },
  });
  const relations = readRelations(
    [
      ...ships,
      from('abroad', entity('Ship:default/x', 'paidBy bank:default/y')),
      from('abroad', entity('Bank:default/y', 'pays ship:default/x')),
    ],
    background,
  );
  const { groups, ties } = relations;
  expect(
    groups.map(({ kind, items }) => `${kind} ${items.map(i => i.name)}`),
  ).toEqual(['bank b', 'from:abroad x,y', 'port p,q', 'sea s', 'ship a,b,c']);
  expect(ties).toEqual([{ from: 'bank', to: 'ship' }]);
  const { at, groupAt } = place(relations, all);
  const circle = groupAt('from:abroad');
  const ship = at('ship:default/x');
  expect(Math.hypot(ship.x - circle.x, ship.y - circle.y)).toBeLessThan(
    circle.r,
  );
});
