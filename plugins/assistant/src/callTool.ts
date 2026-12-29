import type {
  AssistantTool,
  AssistantToolContext,
} from '@internal/plugin-assistant-react';
import { z } from 'zod';

export const toCamelCase = (name: string) =>
  name.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());

/** Checks what a tool is given and turns what goes wrong into an answer. */
export async function callTool(
  tool: AssistantTool,
  args: unknown,
  context: AssistantToolContext,
): Promise<unknown> {
  const parsed = tool.parameters.safeParse(args ?? {});
  if (!parsed.success) return { error: z.prettifyError(parsed.error) };
  try {
    return (await tool.handler(parsed.data, context)) ?? { done: true };
  } catch (error) {
    return { error: (error as Error).message };
  }
}
