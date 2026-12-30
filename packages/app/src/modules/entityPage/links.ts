import { DEFAULT_NAMESPACE, Entity } from '@backstage/catalog-model';

export const SITE = 'portal.caldova-kr/site';
export const SLUG = 'github.com/project-slug';

/** What identifies an entity in an address, in the catalog's order. */
export function pathOf({ kind, metadata }: Entity): string {
  const { namespace = DEFAULT_NAMESPACE, name } = metadata;
  return `/catalog/${namespace}/${kind.toLowerCase()}/${name}`;
}

/** Found out by the portal for repositories, and given as a link in a catalog-info.yaml. */
export function siteOf({ kind, metadata, spec }: Entity): string | undefined {
  const site = metadata.annotations?.[SITE];
  if (site) return site;
  if (kind.toLowerCase() !== 'component' || spec?.type !== 'website') {
    return undefined;
  }
  return metadata.links?.find(({ url }) => /^https?:\/\//.test(url))?.url;
}

/** The repository, or else the file that describes the entity, if that is on GitHub. */
export function githubOf({ metadata }: Entity): string | undefined {
  const { annotations = {} } = metadata;
  if (annotations[SLUG]) return `https://github.com/${annotations[SLUG]}`;
  const location =
    annotations['backstage.io/source-location'] ??
    annotations['backstage.io/managed-by-location'];
  return /^url:(https:\/\/github\.com\/.+)/.exec(location ?? '')?.[1];
}
