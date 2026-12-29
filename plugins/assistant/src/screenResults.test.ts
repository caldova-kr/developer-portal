import { checkScreen, screenResults } from './screenResults';

const failing = (id: string, question: string) => {
  screenResults.fail(id, 'd3 is not defined');
  screenResults.settle(id);
  return checkScreen(
    {},
    {
      toolCall: { id },
      agent: {
        messages: [
          { id: 'earlier', role: 'user' },
          { id: question, role: 'user' },
          { id: `${id}-answer`, role: 'assistant' },
        ],
      },
    },
  );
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
