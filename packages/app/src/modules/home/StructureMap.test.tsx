import type { Entity } from '@backstage/catalog-model';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { edgesOf, StructureMap } from './StructureMap';

const entity = (kind: string, name: string, spec = {}): Entity => ({
  apiVersion: 'v1',
  kind,
  metadata: { name },
  spec,
});

it('keeps linked repositories when the list is cut, and draws only lines between shown boxes', () => {
  const plain = Array.from({ length: 12 }, (_, i) =>
    entity('Component', `plain-${i}`),
  );
  const { container } = render(
    <MemoryRouter>
      <StructureMap
        templates={[entity('Template', 'starter')]}
        repos={[
          ...plain,
          entity('Component', 'made', {
            scaffoldedFrom: 'template:default/starter',
            providesApis: ['api:default/data', 'gone'],
          }),
        ]}
        apis={[entity('API', 'data')]}
      />
    </MemoryRouter>,
  );
  expect(screen.getByLabelText('made')).toBeInTheDocument();
  expect(screen.getByText('외 5개')).toBeInTheDocument();
  // starter → made → data, and nothing for the API that is not in the catalog
  expect(container.querySelectorAll('path')).toHaveLength(2);
});

it('keeps entities of the same name in two namespaces apart', () => {
  const inTeam = entity('Component', 'notes', {
    scaffoldedFrom: 'starter',
    providesApis: ['data', 'default/data', 'not a ref:/'],
  });
  inTeam.metadata.namespace = 'team';
  expect(edgesOf([entity('Component', 'notes'), inTeam])).toEqual({
    made: [{ from: 'template:team/starter', to: 'component:team/notes' }],
    provided: [
      { from: 'component:team/notes', to: 'api:team/data' },
      { from: 'component:team/notes', to: 'api:default/data' },
    ],
  });
});
