import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { portalTranslationRef } from '../language';

/** A kind or a relation in the user's words, or as the catalog calls it where there are none. */
export function useNames() {
  const { t } = useTranslationRef(portalTranslationRef);
  return (of: 'kinds' | 'relations', name: string) => {
    const key = `graph.${of}.${name}`;
    const said = t(key as 'graph.kinds.component');
    return said === key ? name : said;
  };
}
