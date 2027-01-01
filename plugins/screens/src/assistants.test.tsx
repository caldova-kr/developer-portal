import { PropsWithChildren } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { discoveryApiRef } from '@backstage/frontend-plugin-api';
import { mockApis, TestApiProvider } from '@backstage/frontend-test-utils';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { GeneratedScreen } from './GeneratedScreen';
import { Screen, showScreen } from './assistants';
import { screenResults } from './screenResults';

const thread = {
  append: jest.fn(),
  getState: jest.fn(() => ({
    isRunning: false,
    messages: [{ id: 'q1', role: 'user' }],
  })),
};
jest.mock('@assistant-ui/react', () => ({
  useAui: () => ({ thread: () => thread }),
}));
jest.mock('./GeneratedScreen', () => ({
  ...jest.requireActual('./GeneratedScreen'),
  GeneratedScreen: jest.fn(() => <p>a screen</p>),
}));

let go: (path: string) => void;
const Page = ({ children }: PropsWithChildren<{}>) => {
  go = useNavigate();
  return <>{children}</>;
};

const args = { css: '', html: '<p>', jsFunctions: '', jsExpressions: [] };
const running = { type: 'running' };
const waiting = { type: 'requires-action', reason: 'tool-calls' };
const stopped = { type: 'incomplete', reason: 'cancelled' };

function start(first: object, discovery: object = mockApis.discovery()) {
  const addResult = jest.fn();
  const element = (props: object) => (
    <TestApiProvider
      apis={[
        [discoveryApiRef, discovery],
        mockApis.translation(),
        mockApis.error(),
      ]}
    >
      <MemoryRouter>
        <Page>
          <Screen
            {...({ toolCallId: 'call', args, addResult, ...props } as any)}
          />
        </Page>
      </MemoryRouter>
    </TestApiProvider>
  );
  const { rerender } = render(element(first));
  return { addResult, next: (props: object) => rerender(element(props)) };
}
const latest = () => jest.mocked(GeneratedScreen).mock.lastCall![0];

describe('the screen tool', () => {
  beforeEach(() => jest.clearAllMocks());

  it('fits what AI Assistants takes', () => {
    expect(showScreen.name).toMatch(/^[a-z][a-z0-9-]{1,30}__[a-z0-9_]{1,40}$/);
    expect(showScreen.description.length).toBeLessThanOrEqual(4000);
    // The only place the model learns how to call these.
    expect(showScreen.description).toContain('queryCatalog({ filter: {');
    expect(showScreen.description).toContain('fillTemplateForm({ templateRef:');
  });

  it('answers once the screen has settled, and only once', async () => {
    const { addResult, next } = start({ status: running });
    await screen.findByText('a screen');
    next({ status: waiting });
    expect(addResult).not.toHaveBeenCalled();
    act(() => screenResults.settle('call'));
    await waitFor(() => expect(addResult).toHaveBeenCalledTimes(1));
    expect(addResult.mock.calls[0][0]).toMatch(/ran without errors/);

    next({ status: waiting });
    await new Promise(resolve => setTimeout(resolve, 200));
    expect(addResult).toHaveBeenCalledTimes(1);
  });

  it('hears of errors', async () => {
    const { addResult, next } = start({ status: running });
    next({ status: waiting });
    screenResults.fail('call', 'x is not defined');
    screenResults.settle('call');
    await waitFor(() =>
      expect(addResult).toHaveBeenCalledWith(
        expect.objectContaining({ error: ['x is not defined'] }),
      ),
    );
  });

  // An answer sets the model to work again.
  it.each([
    ['one from earlier', [{ status: waiting }]],
    [
      'one with an answer',
      [{ status: running }, { status: waiting, result: 'x' }],
    ],
    ['one the user stopped', [{ status: running }, { status: stopped }]],
  ])('leaves %s alone', async (_, [first, second]) => {
    screenResults.settle('call');
    const { addResult, next } = start(first!);
    await screen.findByText('a screen');
    if (second) next(second);
    await new Promise(resolve => setTimeout(resolve, 200));
    expect(addResult).not.toHaveBeenCalled();
  });

  it.each([
    ['stops', { status: stopped }],
    ['gets another answer', { status: waiting, result: 'x' }],
  ])(
    'keeps its answer to itself when the turn %s meanwhile',
    async (_, then) => {
      const { addResult, next } = start({ status: running });
      await screen.findByText('a screen');
      next({ status: waiting });
      next(then);
      screenResults.settle('call');
      await new Promise(resolve => setTimeout(resolve, 300));
      expect(addResult).not.toHaveBeenCalled();
    },
  );

  it('says so when it cannot find its backend', async () => {
    start(
      { status: running },
      { getBaseUrl: () => Promise.reject(new Error('no')) },
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The screen could not be loaded.',
    );
  });

  it('keeps the screen while the user goes to another page', async () => {
    start({ status: running });
    await screen.findByText('a screen');
    const before = latest().functions;
    act(() => go('/catalog'));
    expect(latest().functions).toBe(before);
  });

  it('lets a screen ask, read and open pages', async () => {
    start({ status: running });
    await screen.findByText('a screen');
    const { functions } = latest();
    expect(functions.map(f => f.name)).toEqual([
      'askAssistant',
      'openPage',
      'fillTemplateForm',
      'queryCatalog',
    ]);
    const call = (name: string, given: object) =>
      functions.find(f => f.name === name)!.handler(given);
    expect(await call('askAssistant', { text: ' ' })).toHaveProperty('error');
    expect(await call('askAssistant', { text: 'more' })).toEqual({
      asked: true,
    });
    expect(thread.append).toHaveBeenCalledWith('more');
    expect(await call('openPage', { path: '/api/x' })).toHaveProperty('error');
  });
});
