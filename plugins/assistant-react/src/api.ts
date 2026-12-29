import { createApiRef } from '@backstage/frontend-plugin-api';

/** Opens the assistant from anywhere in the portal. There is one conversation, whichever door people come in by. */
export interface AssistantApi {
  /** With a prompt, it is asked right away, in the user's name. Only call this for something the user did. */
  open(prompt?: string): void;
  toggle(): void;
  /** For the assistant itself. */
  subscribe(
    listener: (request: { toggle?: boolean; prompt?: string }) => void,
  ): () => void;
}

export const assistantApiRef = createApiRef<AssistantApi>().with({
  id: 'plugin.assistant.entry',
  pluginId: 'assistant',
});
