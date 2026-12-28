import { ago } from './ago';

it('uses the largest unit that fits', () => {
  const now = Date.parse('2026-12-28T12:00:00Z');
  expect(ago('2026-12-28T11:59:40Z', now)).toBe('방금');
  expect(ago('2026-12-28T11:01:00Z', now)).toBe('59분 전');
  expect(ago('2026-12-27T13:00:00Z', now)).toBe('23시간 전');
  expect(ago('2026-12-20T12:00:00Z', now)).toBe('8일 전');
});
