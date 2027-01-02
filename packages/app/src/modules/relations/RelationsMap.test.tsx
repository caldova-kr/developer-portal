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
  // Owning is in the background, in both directions: one line, and the group is folded.
  expect(
    container.querySelectorAll('.portal-relations-lines path'),
  ).toHaveLength(1);
  const crew = screen.getByRole('button', { name: /^Organizations/ });
  expect(crew).toHaveAttribute('aria-expanded', 'false');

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
  fireEvent.click(about.getByRole('button', { name: 'crew' }));
  expect(about.getByText('Owns 3')).toBeInTheDocument();
});

it('finds by name, with what is related', async () => {
  renderMap(sea);
  const box = await screen.findByRole('searchbox');
  fireEvent.change(box, { target: { value: 'colch' } });
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'beagle' })).toBeNull(),
  );
  for (const name of ['argo', 'colchis', 'crew']) {
    expect(screen.getByRole('button', { name })).toBeVisible();
  }
  fireEvent.change(box, { target: { value: 'nowhere' } });
  expect(await screen.findByText('Nothing has that name.')).toBeVisible();
});
