import { restartWithDatabase } from './database';

it('starts over once the database is there, and not before', async () => {
  const answers = [false, false, true];
  const isReady = jest.fn(async () => answers.shift() ?? true);
  await new Promise<void>(exit =>
    restartWithDatabase(
      { isReady },
      { warn: jest.fn() },
      {
        every: 5,
        exit: exit as () => never,
      },
    ),
  );
  expect(isReady).toHaveBeenCalledTimes(3);
});
