export interface Block {
  /** Place on the ground, 0 to 2 each way. The viewer is at 2, 2. */
  x: number;
  y: number;
  height: number;
}

const CENTRE: Block = { x: 1, y: 1, height: 3 };

function hash(text: string): number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  // The low bits alone hardly differ between similar names
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

/**
 * Blocks around the one in the middle, by the name: always the same for it, and seldom those of another. Drawn in this
 * order each covers what is behind it, and none covers the top of the middle one.
 */
export function blocksOf(name: string): Block[] {
  let rest = hash(name);
  const take = (n: number) => {
    const value = rest % n;
    rest = Math.floor(rest / n);
    return value;
  };
  const blocks = [CENTRE];
  for (let x = 0; x < 3; x++) {
    for (let y = 0; y < 3; y++) {
      if (x === 1 && y === 1) continue;
      const height = x + y < 2 ? take(4) : take(3);
      if (height) blocks.push({ x, y, height });
    }
  }
  return blocks.sort((a, b) => a.x + a.y - (b.x + b.y) || a.x - b.x);
}
