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

let failures = { question: '', count: 0 };

/** What the model hears of the screen it made. It may correct one twice for each question, then has to use words. */
export async function checkScreen(
  _args: unknown,
  // The agent of this call. The one a component sees when it registers the tool is a stand-in without messages.
  context: {
    toolCall: { id: string };
    agent?: { messages: { id: string; role: string }[] };
  },
) {
  const errors = await screenResults.wait(context.toolCall.id);
  if (errors === 'unknown') {
    return 'The screen could not be checked. Do not claim that it works; say what it should show.';
  }
  if (!errors.length) return 'The screen is shown and ran without errors.';
  const question =
    [...(context.agent?.messages ?? [])].reverse().find(m => m.role === 'user')
      ?.id ?? '';
  const count = failures.question === question ? failures.count + 1 : 1;
  failures = { question, count };
  return {
    error: errors,
    next:
      count > 2
        ? 'Stop trying. Answer in text instead.'
        : 'Correct this and generate the screen again.',
  };
}
