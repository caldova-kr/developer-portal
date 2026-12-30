import { forPortal } from './forPortal';

const SOURCE = 'url:https://github.com/a/b/tree/main/';
const read = (text: string) => forPortal(text, SOURCE);

it('takes pictures and links from the repository', () => {
  expect(read('![x](docs/x.png "t") and ![y](./y.png)')).toBe(
    '![x](https://raw.githubusercontent.com/a/b/main/docs/x.png "t") and ![y](https://raw.githubusercontent.com/a/b/main/y.png)',
  );
  expect(read('[guide](/docs/guide.md#top)')).toBe(
    '[guide](https://github.com/a/b/blob/main/docs/guide.md#top)',
  );
  expect(read('[![b](b.svg)](LICENSE)')).toBe(
    '[![b](https://raw.githubusercontent.com/a/b/main/b.svg)](https://github.com/a/b/blob/main/LICENSE)',
  );
});

it('leaves whole addresses, anchors and code alone', () => {
  for (const text of [
    '![x](https://e.example/x.png)',
    '[up](#top)',
    '[mail](mailto:a@b.example)',
    '```md\n![x](x.png)\n```',
  ]) {
    expect(read(text)).toBe(text);
  }
  expect(read('```\n[a](b)\n```\n[a](b)')).toBe(
    '```\n[a](b)\n```\n[a](https://github.com/a/b/blob/main/b)',
  );
});

it('names callouts, and touches nothing of other hosts', () => {
  expect(read('> [!IMPORTANT]\n> Read this.')).toBe(
    '> **중요**\n>\n> Read this.',
  );
  expect(
    forPortal('![x](x.png)', 'url:https://gitlab.com/a/b/tree/main/'),
  ).toBe('![x](x.png)');
});
