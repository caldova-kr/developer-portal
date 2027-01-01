import { everyCall } from './model';

it('gives the model the date, and never lets the other side keep the conversation', async () => {
  const { transformParams } = everyCall('low', () => new Date('2027-01-02'));
  const call = (openai?: object) =>
    transformParams!({
      type: 'stream',
      model: {} as any,
      params: {
        prompt: [{ role: 'user', content: [{ type: 'text', text: 'hi' }] }],
        ...(openai && { providerOptions: { openai } }),
      } as any,
    });
  const plain = await call();
  expect(plain.prompt[0]).toMatchObject({
    role: 'system',
    content: expect.stringContaining('2027-01-02'),
  });
  expect(plain.prompt).toHaveLength(2);
  expect(plain.providerOptions?.openai).toEqual({
    reasoningEffort: 'low',
    store: false,
  });
  // The effort someone picks in the chat wins.
  expect(
    (await call({ reasoningEffort: 'high', store: true })).providerOptions
      ?.openai,
  ).toEqual({ reasoningEffort: 'high', store: false });
});
