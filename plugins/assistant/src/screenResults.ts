/**
 * How each generated screen turned out, by the tool call that made it. The tool waits for this, so that the model
 * hears of an error in its code and corrects it, rather than telling the user about a screen that is empty.
 */
const screens = new Map<string, { settled: boolean; errors: string[] }>();

function of(id: string) {
  const screen = screens.get(id) ?? { settled: false, errors: [] };
  screens.set(id, screen);
  return screen;
}

export const screenResults = {
  fail(id: string, message: string) {
    const { errors } = of(id);
    if (errors.length < 5) errors.push(message);
  },
  settle(id: string) {
    of(id).settled = true;
  },
  /** Its errors, or that nobody knows: it may not have loaded. */
  async wait(id: string, timeout = 10_000): Promise<string[] | 'unknown'> {
    const screen = of(id);
    const until = Date.now() + timeout;
    while (!screen.settled && Date.now() < until) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    screens.delete(id);
    return screen.settled || screen.errors.length ? screen.errors : 'unknown';
  },
};
