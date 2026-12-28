const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 60],
  ['month', 30 * 24 * 60],
  ['day', 24 * 60],
  ['hour', 60],
  ['minute', 1],
];

/** How long ago, in the largest unit that fits: 3일 전. */
export function ago(date: string, now = Date.now()): string {
  const minutes = Math.floor((now - Date.parse(date)) / 60_000);
  const [unit, size] = UNITS.find(([, m]) => minutes >= m) ?? ['minute', 1];
  if (minutes < 1) return '방금';
  return new Intl.RelativeTimeFormat('ko').format(
    -Math.floor(minutes / size),
    unit,
  );
}
