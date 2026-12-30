import { blocksOf } from './blocks';

const NAMES = ['notes', 'notes-2', 'notes-3', 'portal', 'portal-api', 'x'];

it('draws a name the same way each time, and others differently', () => {
  expect(blocksOf('notes')).toEqual(blocksOf('notes'));
  const drawn = new Set(NAMES.map(name => JSON.stringify(blocksOf(name))));
  expect(drawn.size).toBe(NAMES.length);
});

it('leaves the top of the middle block to be seen', () => {
  for (const name of NAMES) {
    const blocks = blocksOf(name);
    const middle = blocks.findIndex(b => b.x === 1 && b.y === 1);
    for (const front of blocks.slice(middle + 1)) {
      expect(front.height).toBeLessThan(blocks[middle].height);
    }
  }
});
