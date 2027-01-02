import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { portalTranslationRef } from '../language';

/** A kind or a relation in the user's words, or as the catalog calls it where there are none. */
export function useNames() {
  const { t } = useTranslationRef(portalTranslationRef);
  return (of: 'kinds' | 'relations', name: string) => {
    // What is from outside is grouped by its source instead of its kind
    for (const key of [`graph.${of}.${name}`, `home.sources.${name}`]) {
      const said = t(key as 'graph.kinds.component');
      if (said !== key) return said;
    }
    return name;
  };
}
