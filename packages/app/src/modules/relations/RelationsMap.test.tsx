import {
  renderInTestApp,
  TestApiProvider,
} from '@backstage/frontend-test-utils';
import {
  catalogGraphApiRef,
  DefaultCatalogGraphApi,
} from '@backstage/plugin-catalog-graph';
import { catalogApiRef } from '@backstage/plugin-catalog-react';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { RelationsMap } from './RelationsMap';

const entity = (kind: string, name: string, relations: string[][] = []) => ({
  apiVersion: 'v1',
  kind,
  metadata: { name, namespace: 'default' },
  relations: relations.map(([type, targetRef]) => ({ type, targetRef })),
});

const renderMap = (items: object[]) =>
  renderInTestApp(
    <TestApiProvider
      apis={[
        [
          catalogApiRef,
          { queryEntities: async () => ({ items, pageInfo: {} }) } as any,
        ],
        [catalogGraphApiRef, new DefaultCatalogGraphApi()],
      ]}
    >
      <RelationsMap background={['ownedBy']} />
    </TestApiProvider>,
  );

const owner = ['ownedBy', 'group:default/crew'];
const sea = [
  entity('Ship', 'argo', [['sailsTo', 'port:default/colchis'], owner]),
  entity('Ship', 'beagle', [owner]),
  entity('Port', 'colchis', [['reachedBy', 'ship:default/argo'], owner]),
  entity('Group', 'crew', [
    ['ownerOf', 'ship:default/argo'],
    ['ownerOf', 'ship:default/beagle'],
    ['ownerOf', 'port:default/colchis'],
  ]),
];

it('shows kinds and relations it has no words for, and lists what an item is related to', async () => {
  const { container } = renderMap(sea);
  const ships = await screen.findByRole('region', { name: 'ship' });
  expect(screen.getByRole('region', { name: 'port' })).toBeInTheDocument();
  // Owning is in the background: a tie for each of the two kinds, and a line only for sailing.
  const count = (kind: string) => container.querySelectorAll(`line.${kind}`);
  expect(count('line')).toHaveLength(1);
  expect(count('tie')).toHaveLength(2);

  fireEvent.click(within(ships).getByRole('button', { name: 'argo' }));
  const about = within(screen.getByRole('complementary'));
  expect(about.getByText('sailsTo 1')).toBeInTheDocument();
  expect(about.getByText('Owner 1')).toBeInTheDocument();
  expect(about.getByRole('link', { name: 'Open page' })).toHaveAttribute(
    'href',
    '/catalog/default/ship/argo',
  );
  expect(within(ships).getByRole('button', { name: 'beagle' })).toHaveAttribute(
    'data-state',
    'away',
  );
  // For the one that is chosen, everything is drawn.
  fireEvent.click(about.getByRole('button', { name: 'crew' }));
  expect(about.getByText('Owns 3')).toBeInTheDocument();
  expect(container.querySelectorAll('[data-state="near"].line')).toHaveLength(
    3,
  );

  const head = within(ships).getByRole('button', { name: 'ship 2' });
  fireEvent.click(within(ships).getByRole('button', { name: 'argo' }));
  fireEvent.click(head);
  expect(head).toHaveAttribute('aria-expanded', 'false');
  expect(within(ships).queryByRole('button', { name: 'argo' })).toBeNull();
  // Going there again opens it again.
  fireEvent.click(about.getByRole('button', { name: 'crew' }));
  fireEvent.click(about.getByRole('button', { name: 'argo' }));
  expect(head).toHaveAttribute('aria-expanded', 'true');
});

it('finds by name, with what is related', async () => {
  renderMap(sea);
  const box = await screen.findByRole('searchbox');
  fireEvent.change(box, { target: { value: 'colch' } });
  const state = (name: string) =>
    screen.getByRole('button', { name }).getAttribute('data-state');
  await waitFor(() => expect(state('colchis')).toBe('found'));
  expect(['argo', 'crew', 'beagle'].map(state)).toEqual([null, null, 'away']);
  // Still to be seen while something else is selected
  fireEvent.click(screen.getByRole('button', { name: 'beagle' }));
  expect(['colchis', 'argo'].map(state)).toEqual(['found', 'away']);
  fireEvent.change(box, { target: { value: 'nowhere' } });
  expect(await screen.findByText('Nothing has that name.')).toBeVisible();
});

it('shows one name for groups whose names would cover each other, and comes closer for each of them', async () => {
  // jsdom knows no sizes: long names on a small screen
  const size = (
    name: 'offsetWidth' | 'offsetHeight' | 'clientWidth' | 'clientHeight',
    value: number,
  ) =>
    jest
      .spyOn(
        name.startsWith('client') ? Element.prototype : HTMLElement.prototype,
        name as 'clientWidth',
        'get',
      )
      .mockImplementation(() => value);
  const spies = [
    size('offsetWidth', 230),
    size('offsetHeight', 30),
    size('clientWidth', 200),
    size('clientHeight', 160),
  ];
  try {
    renderMap(sea);
    const pile = await screen.findByRole('button', {
      name: /^Zoom in on .*ship/,
    });
    const ship = screen.getByRole('button', { name: 'ship 2' });
    expect(ship).toHaveAttribute('data-together');
    fireEvent.click(pile);
    await waitFor(() => expect(ship).not.toHaveAttribute('data-together'));
    expect(
      screen.queryByRole('button', { name: /^Zoom in on .*ship/ }),
    ).toBeNull();
    // Folding shows everything again, from far away. The keyboard stays with what its name is in now.
    const focused = () => document.activeElement!;
    const kind = focused().textContent!.split(' ')[0];
    fireEvent.click(focused());
    await waitFor(() =>
      expect(focused()).toHaveAccessibleName(
        expect.stringMatching(`^Zoom in on .*${kind}`),
      ),
    );
  } finally {
    spies.forEach(spy => spy.mockRestore());
  }
});
