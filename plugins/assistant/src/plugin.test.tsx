import { fireEvent, screen } from '@testing-library/react';
import { createFrontendModule } from '@backstage/frontend-plugin-api';
import { renderTestApp } from '@backstage/frontend-test-utils';
import {
  AssistantToolBlueprint,
  defineAssistantTool,
} from '@internal/plugin-assistant-react';
import { z } from 'zod';
import plugin from './index';
import { SCREEN, usedScreen } from './screens';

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
    expect(screen.getByRole('heading', { name: '어시스턴트' })).toHaveFocus();
  });
});

describe('usedScreen', () => {
  it('takes a click only when it was in a generated screen', () => {
    const active = (isActive: boolean | undefined) =>
      Object.defineProperty(navigator, 'userActivation', {
        configurable: true,
        value: isActive === undefined ? undefined : { isActive },
      });
    document.body.innerHTML = `<button></button><div ${SCREEN}><iframe tabindex="0"></iframe></div>`;
    active(true);
    document.querySelector('button')!.focus();
    expect(usedScreen()).toBe(false);
    document.querySelector('iframe')!.focus();
    expect(usedScreen()).toBe(true);
    active(false);
    expect(usedScreen()).toBe(false);
    active(undefined);
    expect(usedScreen()).toBe(false);
  });
});
