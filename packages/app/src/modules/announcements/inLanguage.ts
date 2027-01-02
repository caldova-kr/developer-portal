import type { AnnouncementsApi } from '@backstage-community/plugin-announcements-react';

export type Announcement = Awaited<
  ReturnType<AnnouncementsApi['announcementByID']>
>;

/**
 * An announcement has one title and one body. Translations are in the body, each after a comment that says what it is:
 *
 *   <!-- en
 *   title: Maintenance on Friday
 *   excerpt: The portal is away for an hour
 *   -->
 *
 * What comes before the first one is in the language of the announcement, and for everyone there is no translation for.
 */
export function inLanguage(
  announcement: Announcement,
  language: string,
  languages: string[],
): Announcement {
  const marker = new RegExp(
    `<!--[ \\t]*(${languages.join('|')})[ \\t]*(?:\\r?\\n([^]*?))?-->`,
    'g',
  );
  const marks = [...announcement.body.matchAll(marker)];
  if (!marks.length) return announcement;
  const textOf = (index: number) =>
    announcement.body
      .slice(
        index < 0 ? 0 : marks[index].index! + marks[index][0].length,
        marks[index + 1]?.index,
      )
      .trim();
  const found = marks.findIndex(([, name]) => name === language);
  const head = marks[found]?.[2] ?? '';
  const field = (name: 'title' | 'excerpt') =>
    new RegExp(`^[ \\t]*${name}:[ \\t]*(.+)$`, 'm').exec(head)?.[1].trim() ??
    announcement[name];
  return {
    ...announcement,
    title: field('title'),
    excerpt: field('excerpt'),
    body: textOf(found),
  };
}
