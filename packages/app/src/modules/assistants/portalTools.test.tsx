import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApis, TestApiProvider } from '@backstage/frontend-test-utils';
import { MemoryRouter } from 'react-router-dom';
import { z } from 'zod';
import { cardFor, portalTools } from './portalTools';

jest.mock('@assistant-ui/react', () => ({
  ...jest.requireActual('@assistant-ui/react'),
  useAui: () => ({
    thread: () => ({ getState: () => ({ isRunning: false, messages: [] }) }),
  }),
}));

const running = { type: 'running' };
const waiting = { type: 'requires-action', reason: 'tool-calls' };
const stopped = { type: 'incomplete', reason: 'cancelled' };

function setup(first: object) {
  const made = jest.fn();
  const Card = cardFor(
    {
      name: 'x',
      description: '',
      parameters: z.object({ name: z.string() }),
      handler: async ({ name }, { confirm }) => {
        const { confirmed } = await confirm({
          title: 'Delete it',
          details: [{ label: 'Name', value: name }],
          confirmLabel: 'Delete',
          typeToConfirm: name,
        });
        if (!confirmed) return { declined: true };
        made(name);
        return { deleted: name };
      },
    },
    'delete',
  );
  const addResult = jest.fn();
  const element = (props: object) => (
    <TestApiProvider apis={[mockApis.translation(), mockApis.error()]}>
      <MemoryRouter>
        <Card
          {...({
            toolCallId: 'c',
            args: { name: 'o/r' },
            addResult,
            ...props,
          } as any)}
        />
      </MemoryRouter>
    </TestApiProvider>
  );
  const { rerender } = render(element(first));
  return {
    made,
    addResult,
    next: (props: object) => rerender(element(props)),
  };
}

describe('a tool of the portal in AI Assistants', () => {
  it('does nothing before the person has approved what it shows', async () => {
    const { made, addResult, next } = setup({ status: running });
    next({ status: waiting });
    const approve = await screen.findByRole('button', { name: 'Delete' });
    expect(screen.getByText('o/r')).toBeInTheDocument();
    expect(approve).toBeDisabled();
    expect(made).not.toHaveBeenCalled();

    await userEvent.type(screen.getByRole('textbox'), 'o/r');
    await userEvent.click(approve);
    await waitFor(() =>
      expect(addResult).toHaveBeenCalledWith({ deleted: 'o/r' }),
    );
    expect(made).toHaveBeenCalledTimes(1);
  });

  it('takes the question back when the turn is stopped', async () => {
    const { made, addResult, next } = setup({ status: running });
    next({ status: waiting });
    await screen.findByRole('button', { name: 'Delete' });
    next({ status: stopped });
    await waitFor(() =>
      expect(screen.queryByRole('button')).not.toBeInTheDocument(),
    );
    await act(() => new Promise(resolve => setTimeout(resolve, 50)));
    expect(made).not.toHaveBeenCalled();
    expect(addResult).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('stopped');
  });

  it('asks nothing for a call from an earlier conversation', async () => {
    setup({ status: waiting });
    await act(() => new Promise(resolve => setTimeout(resolve, 50)));
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('is described by the names it has there', () => {
    const text = JSON.stringify(
      portalTools.map(({ name, description }) => [name, description]),
    );
    expect(text).toContain('templates__watch');
    expect(text).not.toMatch(/run_template|watch_task|delete_repository/);
    for (const { inputSchema } of portalTools) {
      expect(inputSchema).toMatchObject({ type: 'object' });
    }
  });
});
