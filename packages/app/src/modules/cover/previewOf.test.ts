import { previewOf } from './previewOf';

it.each([
  ['https://a.github.io/demo', 'https://a.github.io/demo/'],
  ['https://a.github.io/demo/', 'https://a.github.io/demo/'],
  ['https://a.github.io/demo/?lang=ko#top', 'https://a.github.io/demo/'],
  ['https://a.github.io/demo?next=/x/', 'https://a.github.io/demo/'],
  ['https://a.github.io/demo/index.html', 'https://a.github.io/demo/'],
  ['https://a.github.io/v1.2', 'https://a.github.io/v1.2/'],
  ['https://demo.example', 'https://demo.example/'],
])('finds the picture of %s', (site, folder) => {
  expect(previewOf(site)).toBe(`${folder}assets/social-preview.png`);
});
