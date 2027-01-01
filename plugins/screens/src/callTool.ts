import { z } from 'zod';

/** What can be called with arguments a model wrote. */
export interface Callable<C> {
  parameters: z.ZodType<any>;
  handler: (args: any, context: C) => Promise<unknown>;
}

export const toCamelCase = (name: string) =>
  name.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());

/** Checks what a tool is given and turns what goes wrong into an answer. */
export async function callTool<C>(
  tool: Callable<C>,
  args: unknown,
  context: C,
): Promise<unknown> {
  const parsed = tool.parameters.safeParse(args ?? {});
  if (!parsed.success) return { error: z.prettifyError(parsed.error) };
  try {
    return (await tool.handler(parsed.data, context)) ?? { done: true };
  } catch (error) {
    return { error: (error as Error).message };
  }
}
