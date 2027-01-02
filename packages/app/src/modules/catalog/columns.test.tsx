import type { Entity } from '@backstage/catalog-model';
import { render, screen } from '@testing-library/react';
import { columnsFor, Tags } from './columns';

const entity = (spec: object, more: Partial<Entity> = {}): Entity => ({
  apiVersion: 'v1',
  kind: 'Component',
  metadata: { name: 'notes' },
  spec: spec as Entity['spec'],
  ...more,
});
const fieldsOf = (entities: Entity[], filters = {}) =>
  columnsFor({ entities, filters })
    .filter(column => !column.hidden)
    .map(column => String(column.field).split('.').pop());

it('has a column only for what tells something', () => {
  const production = { type: 'website', lifecycle: 'production' };
  expect(fieldsOf([])).toEqual(['entityRef']);
  expect(fieldsOf([entity(production), entity(production)])).toEqual([
    'entityRef',
    'type',
  ]);
  const type = { value: 'website' };
  expect(
    fieldsOf(
      [
        entity(production, {
          relations: [
            { type: 'ownedBy', targetRef: 'group:default/a' },
            { type: 'partOf', targetRef: 'domain:default/d' }, // not a system
          ],
        }),
        entity(
          { ...production, lifecycle: 'deprecated' },
          { metadata: { name: 'old', tags: ['aks'] } },
        ),
      ],
      { type },
    ),
  ).toEqual(['entityRef', 'ownedByRelationsTitle', 'lifecycle', 'tags']);
});

it('keeps many tags in one line, and says how many more there are', () => {
  render(<Tags tags={['aks', 'azure', 'bicep', 'helm']} />);
  expect(screen.getByText('azure')).toBeInTheDocument();
  expect(screen.queryByText('bicep')).not.toBeInTheDocument();
  expect(screen.getByText('+2')).toHaveAttribute('title', 'bicep, helm');
});
