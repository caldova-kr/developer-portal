import {
  CopilotChatAssistantMessage,
  CopilotKitProvider,
} from '@copilotkit/react-core/v2';
import { render, screen } from '@testing-library/react';
import { ANSWER } from './Chat';

it('loads nothing that an answer names', async () => {
  const content =
    '![A picture](https://camo.githubusercontent.com/x)\n\n```mermaid\nflowchart LR\n```\n';
  const { container } = render(
    <CopilotKitProvider>
      <CopilotChatAssistantMessage
        message={{ id: 'm1', role: 'assistant', content }}
        {...(ANSWER as any)}
      />
    </CopilotKitProvider>,
  );
  expect(
    await screen.findByRole('link', { name: 'A picture' }),
  ).toHaveAttribute('href', 'https://camo.githubusercontent.com/x');
  expect(await screen.findByText(/flowchart LR/)).toBeInTheDocument();
  expect(container.querySelector('img')).toBeNull();
});
