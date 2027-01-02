import { discoveryApiRef, fetchApiRef } from '@backstage/frontend-plugin-api';
import {
  renderInTestApp,
  TestApiProvider,
} from '@backstage/frontend-test-utils';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { References } from './References';

function show() {
  const state = { down: false };
  let list = [{ repository: 'Azure/AKS', source: 'microsoft' }];
  const sent: unknown[] = [];
  const fetch = async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    if (method === 'DELETE') {
      sent.push(url);
      list = list.filter(r => !url.endsWith(`/references/${r.repository}`));
      return new Response(null, { status: 204 });
    }
    if (method === 'PUT') {
      sent.push(`back ${url}`);
      list = [...list, { repository: 'Azure/AKS', source: 'microsoft' }];
      return Response.json({ repository: 'Azure/AKS' });
    }
    if (method === 'POST') {
      const { address, source } = JSON.parse(String(init!.body));
      sent.push({ address, source });
      if (address === 'caldova-kr/notes') {
        return Response.json({ refusal: 'own' }, { status: 400 });
      }
      list = [...list, { repository: address, source }];
      return Response.json({ repository: address }, { status: 201 });
    }
    if (state.down) return new Response('', { status: 503 });
    return Response.json({
      sources: ['microsoft', 'external'],
      references: list.map(r => ({
        ...r,
        description: null,
        missing: false,
        entityRef: null,
      })),
    });
  };
  renderInTestApp(
    <TestApiProvider
      apis={[
        [fetchApiRef, { fetch } as any],
        [discoveryApiRef, { getBaseUrl: async () => 'http://x/api/catalog' }],
      ]}
    >
      <References />
    </TestApiProvider>,
  );
  return { sent, state };
}

const add = async (address: string) => {
  fireEvent.change(await screen.findByLabelText('GitHub address'), {
    target: { value: address },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
};

it('adds from the chosen source, removes, and takes that back', async () => {
  const { sent } = show();
  fireEvent.click(await screen.findByLabelText('External'));
  await add('other/tool');
  expect(await screen.findByText(/other\/tool has been added/)).toBeVisible();
  expect(sent).toEqual([{ address: 'other/tool', source: 'external' }]);
  expect(screen.getByLabelText('GitHub address')).toHaveValue('');

  fireEvent.click(screen.getByRole('button', { name: 'Remove Azure/AKS' }));
  const undo = await screen.findByRole('button', { name: 'Undo' });
  await waitFor(() => expect(undo).toBeEnabled());
  expect(screen.queryByText('Azure/AKS')).not.toBeInTheDocument();
  fireEvent.click(undo);
  expect(await screen.findByText('Azure/AKS')).toBeInTheDocument();
  expect(sent.at(-1)).toBe('back http://x/api/catalog/references/Azure/AKS');
});

it('says why one cannot be added, and keeps what was typed', async () => {
  show();
  await add('caldova-kr/notes');
  expect(
    await screen.findByText(/registered by themselves/),
  ).toBeInTheDocument();
  expect(screen.getByLabelText('GitHub address')).toHaveValue(
    'caldova-kr/notes',
  );
});

it('says what was done even when the list cannot be read afterwards', async () => {
  const { sent, state } = show();
  const button = { name: 'Remove Azure/AKS' };
  const remove = await screen.findByRole('button', button);
  state.down = true;
  fireEvent.click(remove);
  expect(
    await screen.findByText('The list could not be loaded.'),
  ).toBeInTheDocument();
  expect(screen.queryByText(/did not work/)).not.toBeInTheDocument();
  state.down = false;
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  await waitFor(() => expect(sent).toHaveLength(2));
  await waitFor(() =>
    expect(
      screen.queryByText('The list could not be loaded.'),
    ).not.toBeInTheDocument(),
  );
});
