import { githubOf, pathOf, siteOf } from './links';

// As in the example of the home page's guide, registered by its address
const byHand = {
  apiVersion: 'backstage.io/v1alpha1',
  kind: 'Component',
  metadata: {
    name: 'my-site',
    namespace: 'team',
    links: [{ url: 'https://example.com', title: '사이트' }],
    annotations: {
      'backstage.io/managed-by-location':
        'url:https://github.com/a/b/blob/main/catalog-info.yaml',
    },
  },
  spec: { type: 'website' },
};

it('finds its way around an entity the portal did not collect itself', () => {
  expect(pathOf(byHand)).toBe('/catalog/team/component/my-site');
  expect(siteOf(byHand)).toBe('https://example.com');
  expect(githubOf(byHand)).toBe(
    'https://github.com/a/b/blob/main/catalog-info.yaml',
  );
});

it('does not take any link for a site, nor any host for GitHub', () => {
  expect(siteOf({ ...byHand, spec: { type: 'library' } })).toBeUndefined();
  expect(siteOf({ ...byHand, kind: 'System' })).toBeUndefined();
  expect(
    githubOf({
      ...byHand,
      metadata: {
        name: 'x',
        annotations: {
          'backstage.io/managed-by-location': 'url:https://gitlab.com/a/b',
        },
      },
    }),
  ).toBeUndefined();
});
