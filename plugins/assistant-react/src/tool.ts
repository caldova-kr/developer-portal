import {
  ApiHolder,
  createExtensionBlueprint,
  createExtensionDataRef,
} from '@backstage/frontend-plugin-api';
import type { z } from 'zod';

/** What the portal asks the person before something is made or deleted. */
export interface ConfirmRequest {
  title: string;
  message?: string;
  details?: Array<{ label: string; value: string }>;
  confirmLabel: string;
  danger?: boolean;
  /** The person has to type exactly this. */
  typeToConfirm?: string;
}

export type ConfirmResult = { confirmed: boolean; typed: string };

export interface AssistantToolContext {
  apis: ApiHolder;
  /** Shows another page of the portal. */
  navigate: (path: string) => void;
  /** A dialog of the portal itself. A generated screen can neither draw nor press it. */
  confirm: (request: ConfirmRequest) => Promise<ConfirmResult>;
}

/** Something the assistant can do in the browser, as the person signed in there. */
export interface AssistantTool<T = any> {
  /** snake_case; the model calls it by this name. */
  name: string;
  /** For the model: what it does, when to use it and what comes back. */
  description: string;
  parameters: z.ZodType<T>;
  /** What it returns goes to the model. Return `{ error }` for something the model can put right. */
  handler: (args: T, context: AssistantToolContext) => Promise<unknown>;
  /** Left out where this says no, such as without the settings it needs. */
  available?: (apis: ApiHolder) => boolean;
  /** Also for screens the model generates, as camelCase. Only for what may happen without asking. */
  inGeneratedUi?: boolean;
  /** Also for agents of the browser (WebMCP). Only for what may happen without asking. */
  webmcp?: boolean;
}

export const defineAssistantTool = <T>(
  tool: AssistantTool<T>,
): AssistantTool<T> => tool;

const toolDataRef = createExtensionDataRef<AssistantTool>().with({
  id: 'assistant.tool',
});

/** Adds a tool to the assistant, from any plugin or module. */
export const AssistantToolBlueprint = createExtensionBlueprint({
  kind: 'assistant-tool',
  attachTo: { id: 'app-root-element:assistant', input: 'tools' },
  output: [toolDataRef],
  dataRefs: { tool: toolDataRef },
  factory: (params: { tool: AssistantTool }) => [toolDataRef(params.tool)],
});
