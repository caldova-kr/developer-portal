import { Announcement, inLanguage } from './inLanguage';

const announcement = (body: string) =>
  ({ id: 'a', title: '점검', excerpt: '잠시 멈춥니다', body } as Announcement);
const parts = (body: string, language: string) => {
  const found = inLanguage(announcement(body), language, ['ko', 'en', 'ja']);
  return [found.title, found.excerpt, found.body];
};
const both = `금요일에 점검합니다.

<!-- en
title: Maintenance: Friday
excerpt: Away for an hour
-->

We are down on Friday.

<!-- a note to myself -->

<!-- ja -->
金曜日`;

it('gives each language its own part', () => {
  expect(parts(both, 'ko')).toEqual([
    '점검',
    '잠시 멈춥니다',
    '금요일에 점검합니다.',
  ]);
  expect(parts(both, 'en')).toEqual([
    'Maintenance: Friday',
    'Away for an hour',
    'We are down on Friday.\n\n<!-- a note to myself -->',
  ]);
  expect(parts(both.replaceAll('\n', '\r\n'), 'en').slice(0, 2)).toEqual([
    'Maintenance: Friday',
    'Away for an hour',
  ]);
  // Without a title of its own, the one there is
  expect(parts(both, 'ja')).toEqual(['점검', '잠시 멈춥니다', '金曜日']);
});

it('leaves an announcement in one language as it is', () => {
  const one = announcement('금요일 <!-- todo --> 점검');
  expect(inLanguage(one, 'en', ['ko', 'en'])).toBe(one);
  expect(parts(both.replace('<!-- ja -->', ''), 'ja')[2]).toBe(
    '금요일에 점검합니다.',
  );
});
