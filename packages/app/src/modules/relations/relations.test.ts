import type { Entity } from '@backstage/catalog-model';
import { curve, find, layOut, readRelations } from './relations';

/** Kinds and relations nobody has heard of: the map has to go by what it is given. */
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
const names = (groups: { kind: string; column?: number; items: any[] }[]) =>
  groups.map(({ kind, column, items }) => [
    kind,
    column,
    items.map(({ name }) => name).join(''),
  ]);

it('groups whatever kinds there are, and puts linked ones next to each other', () => {
  const { groups, lines, around } = readRelations(ships, background);
  // Ports are the most linked. The bank is only in the background, and the rumour is related to nothing there is.
  expect(names(groups)).toEqual([
    ['port', 0, 'pq'],
    ['sea', 1, 's'],
    ['ship', 1, 'acb'],
    ['bank', undefined, 'b'],
  ]);
  expect(lines).toHaveLength(3); // each once, though both ends tell of it
  expect([...around.get('ship:default/a')!]).toEqual([
    ['port:default/p', ['sailsTo']],
    ['bank:default/b', ['paidBy']],
  ]);
});

it('draws the same relations when nothing is in the background', () => {
  const { groups, lines } = readRelations(ships, new Set());
  expect(lines).toHaveLength(6);
  expect(groups.every(({ column }) => column !== undefined)).toBe(true);
});

it('finds by name, with what is related', () => {
  const relations = readRelations(ships, background);
  expect(find(relations, ' ')).toBeUndefined();
  const { found, shown } = find(relations, 'SEA:')!;
  expect([...found]).toEqual(['sea:default/s']);
  expect([...shown]).toEqual(['sea:default/s', 'port:default/p']);
});

it('knows of a relation from both ends, though only one tells of it', () => {
  const relations = readRelations(
    [
      entity('Ship:default/a', 'sailsTo port:default/p'),
      entity('Port:default/p'),
    ],
    background,
  );
  expect([...find(relations, 'port:')!.shown]).toContain('ship:default/a');
  expect(relations.around.get('port:default/p')).toEqual(
    new Map([['ship:default/a', []]]),
  );
});

it('has room for lines within the last column', () => {
  const { groups } = readRelations(
    [
      entity(
        'Ship:default/a',
        'sailsTo port:default/p',
        'sailsTo port:default/q',
      ),
      entity(
        'Ship:default/b',
        'sailsTo port:default/p',
        'follows ship:default/a',
      ),
      entity('Port:default/p', 'near port:default/q'),
      entity('Port:default/q'),
    ],
    background,
  );
  const { at, width } = layOut(
    groups,
    () => true,
    () => false,
  );
  const ends = [
    'port:default/p',
    'port:default/q',
    'ship:default/a',
    'ship:default/b',
  ];
  const last = ends.map(at).filter(({ column }) => column === 1);
  expect(last).toHaveLength(2);
  const xs = curve(last[0], last[1])!
    .match(/[\d.]+(?= [\d.]+)/g)!
    .map(Number);
  expect(Math.max(...xs)).toBeLessThanOrEqual(width);
});

it('cuts long groups, and leads the lines of what is cut to where it went', () => {
  const many = Array.from({ length: 30 }, (_, i) =>
    entity(`Ship:default/s${i}`, 'sailsTo port:default/p'),
  );
  const { groups } = readRelations(
    [...many, entity('Port:default/p')],
    background,
  );
  const ship = (cut: ReturnType<typeof layOut>) =>
    cut.boxes.find(({ kind }) => kind === 'ship')!;
  const all = () => true;
  const none = () => false;

  const cut = layOut(groups, all, none);
  expect(ship(cut)).toMatchObject({ more: 22 });
  expect(ship(cut).rows).toHaveLength(8);
  const last = groups.find(({ kind }) => kind === 'ship')!.items.slice(-2);
  expect(cut.at(last[0].ref)).toEqual(cut.at(last[1].ref));
  expect(cut.at(last[0].ref).y).toBeLessThan(ship(cut).height);
  expect(curve(cut.at(last[0].ref), cut.at(last[1].ref))).toBeUndefined();

  expect(ship(layOut(groups, all, all))).toMatchObject({ more: 0 });
  expect(ship(layOut(groups, all, all)).rows).toHaveLength(30);
  const folded = layOut(groups, none, none);
  expect(ship(folded).rows).toHaveLength(0);
  expect(folded.height).toBeLessThan(cut.height);
});
