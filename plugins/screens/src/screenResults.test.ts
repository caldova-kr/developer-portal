import { checkScreen, screenResults } from './screenResults';

const failing = (id: string, question: string) => {
  screenResults.fail(id, 'd3 is not defined');
  screenResults.settle(id);
  return checkScreen(id, question);
};

describe('checkScreen', () => {
  it('lets the model correct a screen twice, anew for each question', async () => {
    const again = {
      next: expect.stringContaining('generate the screen again'),
    };
    const stop = { next: expect.stringContaining('Stop trying') };

    expect(await failing('1', 'q1')).toMatchObject(again);
    expect(await failing('2', 'q1')).toMatchObject(again);
    expect(await failing('3', 'q1')).toMatchObject(stop);
    expect(await failing('4', 'q2')).toMatchObject(again);
  });
});

describe('screenResults', () => {
  it('keeps the results of two screens apart', async () => {
    screenResults.fail('a', 'A is broken');
    screenResults.settle('b');
    screenResults.settle('a');
    expect(await screenResults.wait('b')).toEqual([]);
    expect(await screenResults.wait('a')).toEqual(['A is broken']);
  });

  it('does not call a screen that never reported a success', async () => {
    expect(await screenResults.wait('c', 50)).toBe('unknown');
  });
});
