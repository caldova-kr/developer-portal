import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { portalTranslationRef, useSourceName } from '../language';
import { FROM } from './relations';

/** A kind, a source or a relation in the user's words, or as the catalog calls it where there are none. */
export function useNames() {
  const { t } = useTranslationRef(portalTranslationRef);
  const sourceName = useSourceName();
  return (of: 'kinds' | 'relations', id: string) => {
    if (of === 'kinds' && id.startsWith(FROM)) {
      return sourceName(id.slice(FROM.length));
    }
    const key = `graph.${of}.${id}`;
    const said = t(key as 'graph.kinds.component');
    return said === key ? id : said;
  };
}
