const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 60],
  ['month', 30 * 24 * 60],
  ['day', 24 * 60],
  ['hour', 60],
  ['minute', 1],
];

/** How long ago, in the largest unit that fits: 3 days ago. */
export function ago(date: string, language: string, now = Date.now()): string {
  const minutes = Math.floor((now - Date.parse(date)) / 60_000);
  if (minutes < 1) {
    return new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(
      0,
      'second',
    );
  }
  const [unit, size] = UNITS.find(([, m]) => minutes >= m)!;
  return new Intl.RelativeTimeFormat(language).format(
    -Math.floor(minutes / size),
    unit,
  );
}
