import type { BackstageCredentials } from '@backstage/backend-plugin-api';
import type {
  ActionsService,
  ActionsServiceAction,
} from '@backstage/backend-plugin-api/alpha';
import type { JsonObject } from '@backstage/types';
import type { ToolDefinition } from '@copilotkit/runtime/v2';

const MAX_OUTPUT = 60_000;

/** Says it is read-only, but runs a template the caller wrote. */
const REFUSED = new Set(['scaffolder:dry-run-template']);

/**
 * What the model can do on the server: read. This is the whole of it. An action that writes is never offered, so
 * there is no name to call it by, whatever the model was told or has read.
 */
export function isReadOnly(action: ActionsServiceAction): boolean {
  return (
    action.attributes?.readOnly === true &&
    action.attributes?.destructive === false &&
    !REFUSED.has(action.id)
  );
}

function toOutput(output: unknown): unknown {
  const text = JSON.stringify(output) ?? 'null';
  if (text.length <= MAX_OUTPUT) return output;
  return {
    truncated: true,
    note: 'Too long. Ask again for less: fewer fields, a filter or a smaller limit.',
    beginning: text.slice(0, MAX_OUTPUT),
  };
}

export async function readOnlyTools(
  actions: ActionsService,
  credentials: BackstageCredentials,
): Promise<ToolDefinition[]> {
  const { actions: all } = await actions.list({ credentials });
  return all.filter(isReadOnly).map(action => ({
    name: action.id.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 64),
    description: `${action.title}. ${action.description}`,
    // The plugin that owns the action validates what it is given.
    parameters: {
      '~standard': {
        version: 1,
        vendor: 'backstage',
        validate: (value: unknown) => ({ value }),
        jsonSchema: {
          input: () => action.schema.input,
          output: () => action.schema.input,
        },
      },
    } as ToolDefinition['parameters'],
    execute: async (input: unknown) => {
      try {
        const { output } = await actions.invoke({
          id: action.id,
          input: input as JsonObject,
          credentials,
        });
        return toOutput(output);
      } catch (error) {
        // The model can correct a wrong question; a failed turn it cannot.
        return { error: (error as Error).message };
      }
    },
  }));
}
