import { fireEvent, screen } from '@testing-library/react';
import { createFrontendModule } from '@backstage/frontend-plugin-api';
import { renderTestApp } from '@backstage/frontend-test-utils';
import {
  AssistantToolBlueprint,
  defineAssistantTool,
} from '@internal/plugin-assistant-react';
import { z } from 'zod';
import plugin from './index';
import { listenToFrame } from '@internal/plugin-screens';

jest.mock('./Chat', () => ({
  Chat: ({ tools }: { tools: Array<{ name: string }> }) => (
    <ul>
      {tools.map(tool => (
        <li key={tool.name}>{tool.name}</li>
      ))}
    </ul>
  ),
}));

describe('assistant plugin', () => {
  it('opens with its own tools and those of other modules', async () => {
    const other = createFrontendModule({
      pluginId: 'assistant',
      extensions: [
        AssistantToolBlueprint.make({
          name: 'other',
          params: {
            tool: defineAssistantTool({
              name: 'other_tool',
              description: '',
              parameters: z.object({}),
              handler: async () => 1,
            }),
          },
        }),
      ],
    });
    renderTestApp({ features: [plugin, other] });
    await new Promise(resolve => setTimeout(resolve, 500));
    expect(screen.queryByText('open_page')).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'i', ctrlKey: true });
    expect(await screen.findByText('other_tool')).toBeInTheDocument();
    for (const name of ['read_screen', 'open_page', 'fill_template_form']) {
      expect(screen.getByText(name)).toBeInTheDocument();
    }
    expect(screen.getByRole('heading', { name: 'Assistant' })).toHaveFocus();
  });

  it('keeps the keyboard out of the page while it covers it', async () => {
    renderTestApp({ features: [plugin] });
    await new Promise(resolve => setTimeout(resolve, 500));
    const page = document.body.appendChild(document.createElement('button'));
    page.focus();
    fireEvent.keyDown(window, { key: 'i', ctrlKey: true });
    const full = await screen.findByRole('button', { name: 'Full screen' });
    expect(page).not.toHaveAttribute('inert');

    fireEvent.click(full);
    expect(page).toHaveAttribute('inert');
    expect(full.closest('[inert]')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(page).not.toHaveAttribute('inert');
    expect(page).toHaveFocus();
    page.remove();
  });
});

describe('listenToFrame', () => {
  const settle = () => new Promise(resolve => setTimeout(resolve, 20));

  it('counts what was done in this frame, for a while', async () => {
    document.body.innerHTML = '<iframe></iframe><iframe></iframe>';
    const [frame, other] = Array.from(document.querySelectorAll('iframe'));
    let time = 0;
    const onEscape = jest.fn();
    const line = listenToFrame(frame, onEscape, () => time);
    const port = () => {
      const p = { onmessage: undefined as any, close: jest.fn() };
      return { p, say: (data: string) => p.onmessage?.({ data }) };
    };
    const send = (source: Window | null, p: object, data: string) => {
      const event = new MessageEvent('message', { data, source });
      Object.defineProperty(event, 'ports', { value: [p] });
      window.dispatchEvent(event);
    };
    const [foreign, mine, late] = [port(), port(), port()];
    send(other.contentWindow, foreign.p, 'portal-screen-line');
    send(frame.contentWindow, mine.p, 'portal-screen-line');
    // Generated code can send one as well, but comes second.
    send(frame.contentWindow, late.p, 'portal-screen-line');
    await settle();

    frame.focus();
    foreign.say('used');
    late.say('used');
    expect(line.recentlyUsed()).toBe(false);
    mine.say('used');
    expect(line.recentlyUsed()).toBe(true);
    other.focus();
    expect(line.recentlyUsed()).toBe(false);
    frame.focus();
    time = 6000;
    expect(line.recentlyUsed()).toBe(false);
    mine.say('used');
    line.spend();
    expect(line.recentlyUsed()).toBe(false);
    mine.say('escape');
    expect(onEscape).toHaveBeenCalledTimes(1);
    line.stop();
  });
});
