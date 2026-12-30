import { forPortal } from './forPortal';

const SOURCE = 'url:https://github.com/a/b/tree/main/';
const RAW = 'https://raw.githubusercontent.com/a/b/main';
const BLOB = 'https://github.com/a/b/blob/main';
const nameOf = (callout: string) => callout.toUpperCase();
const read = (text: string) => forPortal(text, SOURCE, nameOf);

it.each([
  ['![x](docs/x.png "t")', `![x](${RAW}/docs/x.png "t")`],
  [
    '![y](./y.png) ![z](<my z.png>)',
    `![y](${RAW}/y.png) ![z](${RAW}/my%20z.png)`,
  ],
  ['[guide](/docs/guide.md#top)', `[guide](${BLOB}/docs/guide.md#top)`],
  ['[issues](../../issues)', '[issues](https://github.com/a/b/issues)'],
  ['[![b](b.svg)](LICENSE)', `[![b](${RAW}/b.svg)](${BLOB}/LICENSE)`],
  [
    '![l][l] [g]\n\n[l]: l.svg\n[g]: g.md',
    `![l][l] [g]\n\n[l]: ${RAW}/l.svg\n[g]: ${BLOB}/g.md`,
  ],
])('takes %j from the repository', (text, expected) => {
  expect(read(text)).toBe(expected);
});

it.each([
  '![x](https://e.example/x.png)',
  '[up](#top)',
  '[mail](mailto:a@b.example)',
  '```md\n![x](x.png)\n```',
  'Write `[guide](docs/guide.md)` for a link.',
  'As in:\n\n    ![x](x.png)\n',
  'Call `handlers[name](event)`.',
  '````md\n```\n[a](b)\n```\n[c](d)\n````',
])('leaves %j alone', text => {
  expect(read(text)).toBe(text);
});

it('names callouts', () => {
  expect(read('> [!IMPORTANT]\n> Read this.')).toBe(
    '> **IMPORTANT**\\\n> Read this.',
  );
  expect(read('> [!NOTE] \n> Read this.')).toBe('> **NOTE**\\\n> Read this.');
  expect(read('> [!NOTE]\n>\n> Read this.')).toBe(
    '> **NOTE**\n>\n> Read this.',
  );
});

it('reads a branch with slashes, and no other hosts', () => {
  expect(
    forPortal(
      '![x](x.png)',
      'url:https://github.com/a/b/tree/release/2026/',
      nameOf,
    ),
  ).toBe('![x](https://raw.githubusercontent.com/a/b/release/2026/x.png)');
  expect(
    forPortal('![x](x.png)', 'url:https://gitlab.com/a/b/tree/main/', nameOf),
  ).toBe('![x](x.png)');
});
