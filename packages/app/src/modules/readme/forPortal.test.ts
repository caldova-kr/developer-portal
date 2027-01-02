import { forPortal, picturesElsewhere, withPictures } from './forPortal';
import { throughGithub } from './throughGithub';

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
    `![l](${RAW}/l.svg) [g]\n\n[l]: ${BLOB}/l.svg\n[g]: ${BLOB}/g.md`,
  ],
  [
    '<p align="center"><img width="9" src="x.png"> <a href=LICENSE>l</a></p>',
    `<p align="center"><img width="9" src="${RAW}/x.png"> <a href="${BLOB}/LICENSE">l</a></p>`,
  ],
  [
    '<img alt="a > b src=x.png" src="a&#32;b.png?x=1&amp;y=2">',
    `<img alt="a > b src=x.png" src="${RAW}/a%20b.png?x=1&amp;y=2">`,
  ],
  ['![x](//cdn.example/x.png)', '![x](https://cdn.example/x.png)'],
  [
    '![a \\] b][x\\]y]\n\n[x\\]y]: z.png',
    `![a \\] b](${RAW}/z.png)\n\n[x\\]y]: ${BLOB}/z.png`,
  ],
  [
    "See <img\n  src='./a b.svg#gh-dark-mode-only'> here",
    `See <img\n  src="${RAW}/a%20b.svg#gh-dark-mode-only"> here`,
  ],
  [
    '![x](https://github.com/c/d/blob/main/x.png)',
    '![x](https://github.com/c/d/raw/main/x.png)',
  ],
])('takes %j from the repository', (text, expected) => {
  expect(read(text)).toBe(expected);
});

it.each([
  '![x](https://e.example/x.png)',
  '[up](#top)',
  '[mail](mailto:a@b.example)',
  '```html\n<img src="x.png">\n```',
  '<img alt="src=x.png" data-src="y.png">',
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

it('shows pictures from elsewhere through GitHub', async () => {
  const badge = 'https://badges.example/a?b=1&c=2';
  const text = [
    `![one](${badge}) [link](https://site.example/)`,
    '![ours](https://raw.githubusercontent.com/a/b/main/x.png)',
    `<a href="https://site.example/"><img src="${badge.replace(
      '&',
      '&amp;',
    )}"></a>`,
    '![two][t] [there][t]\n\n[t]: http://t.example/t.png "T"',
    '![not](https://not.example/github.com/x.png)',
    '![dark](https://d.example/d.svg#gh-dark-mode-only)',
  ].join('\n\n');
  const pictures = picturesElsewhere(text);
  expect(pictures).toEqual([
    badge,
    'http://t.example/t.png',
    'https://not.example/github.com/x.png',
    'https://d.example/d.svg#gh-dark-mode-only',
  ]);

  const before = window.fetch;
  const camo = 'https://camo.githubusercontent.com';
  const fetch = jest.fn(
    async (..._: any[]) =>
      new Response(
        // One it has no answer for, and one that is not its own
        `<p><img alt="1" src="${camo}/t"></p><p><img alt="0" src="${camo}/b"></p>
         <p><img alt="2" src="https://not.example/github.com/x.png"></p>
         <p><img alt="3" src="${camo}/d"></p>`,
      ),
  );
  window.fetch = fetch as any;
  try {
    const found = await throughGithub(pictures, 'tok');
    expect(JSON.parse(fetch.mock.calls[0][1].body).text).toContain(
      '<img alt="0" src="https://badges.example/a?b=1&amp;c=2">',
    );
    const shown = withPictures(text, found);
    expect(shown).toContain(`![one](${camo}/b) [link](https://site.example/)`);
    expect(shown).toContain(
      `<a href="https://site.example/"><img src="${camo}/b"></a>`,
    );
    // The link still goes to where it did
    expect(shown).toContain(
      `![two](${camo}/t "T") [there][t]\n\n[t]: http://t.example/t.png`,
    );
    expect(shown).toContain(`![dark](${camo}/d#gh-dark-mode-only)`);
    expect(shown).toContain('![not](https://not.example/github.com/x.png)');
  } finally {
    window.fetch = before;
  }
});
