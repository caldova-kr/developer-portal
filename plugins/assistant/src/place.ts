import type { assistantTranslationRef, Translate } from './translation';

/** Where the user is, as far as the address tells. */
export interface Place {
  path: string;
  /** What is shown there, for the user. */
  label: string;
  entityRef?: string;
}

const PAGES = [
  [/^\/$/, 'place.home'],
  [/^\/catalog\/?$/, 'place.catalog'],
  [/^\/create\/tasks\/[^/]+/, 'place.tasks'],
  [/^\/create/, 'place.create'],
  [/^\/api-docs/, 'place.apis'],
  [/^\/catalog-graph/, 'place.graph'],
  [/^\/tech-radar/, 'place.radar'],
  [/^\/announcements/, 'place.announcements'],
  [/^\/search/, 'place.search'],
] as const;

function decode(part: string) {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

export function placeOf(pathname: string, search: string, t: Translate): Place {
  const path = `${pathname}${search}`;
  const [, area, ...parts] = pathname.split('/').map(decode);
  if (area === 'catalog' && parts.length >= 3) {
    const [namespace, kind, name] = parts;
    return { path, label: name, entityRef: `${kind}:${namespace}/${name}` };
  }
  if (area === 'create' && parts[0] === 'templates' && parts.length >= 3) {
    const [, namespace, name] = parts;
    return { path, label: name, entityRef: `template:${namespace}/${name}` };
  }
  const page = PAGES.find(([pattern]) => pattern.test(pathname));
  return { path, label: page ? t(page[1]) : pathname };
}

type Suggestion = { title: string; message: string };
type Topic = keyof typeof assistantTranslationRef.T extends infer Key
  ? Key extends `suggest.${infer Name}.title`
    ? Name
    : never
  : never;

function topicsFor({ path, entityRef }: Place): Topic[] {
  if (entityRef?.startsWith('template:')) {
    return ['useTemplate', 'whatItMakes', 'madeWithIt'];
  }
  if (entityRef?.startsWith('api:')) return ['understandApi', 'whoUsesApi'];
  if (entityRef) return ['lately', 'linkedWith', 'compare'];
  if (path.startsWith('/create/tasks/')) return ['explainRun', 'make'];
  if (path.startsWith('/create')) return ['make', 'mine'];
  return ['overview', 'links', 'make', 'mine'];
}

/** What people are likely to ask where they are. */
export const suggestionsFor = (place: Place, t: Translate): Suggestion[] =>
  topicsFor(place).map(topic => ({
    title: t(`suggest.${topic}.title`),
    message: (t as any)(`suggest.${topic}.message`, { name: place.label }),
  }));
