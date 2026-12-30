import { lookOf, statusOf } from './looks';

const entity = (kind: string, type?: string) => ({
  apiVersion: 'backstage.io/v1alpha1',
  kind,
  metadata: { name: 'x' },
  spec: { type },
});

it('tells the kinds of entities apart', () => {
  expect(lookOf(entity('Component', 'website'))).toBe('website');
  expect(lookOf(entity('Component', 'repository'))).toBe('repository');
  // A repository that holds a template goes with the template
  expect(lookOf(entity('Component', 'template-repository'))).toBe('template');
  expect(lookOf(entity('Template', 'website'))).toBe('template');
  expect(lookOf(entity('API', 'openapi'))).toBe('api');
  expect(lookOf(entity('Group', 'organization'))).toBe('other');
});

it('does not call an unknown lifecycle good or bad', () => {
  expect(statusOf('Production')).toBe('success');
  expect(statusOf('deprecated')).toBe('danger');
  expect(statusOf('beta')).toBe('info');
});
