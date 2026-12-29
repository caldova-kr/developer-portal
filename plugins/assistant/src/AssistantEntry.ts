import type { AssistantApi } from '@internal/plugin-assistant-react';

type Listener = Parameters<AssistantApi['subscribe']>[0];

export class AssistantEntry implements AssistantApi {
  private readonly listeners = new Set<Listener>();

  open(prompt?: string) {
    this.listeners.forEach(listener => listener({ prompt }));
  }

  toggle() {
    this.listeners.forEach(listener => listener({ toggle: true }));
  }

  subscribe(listener: Listener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}
