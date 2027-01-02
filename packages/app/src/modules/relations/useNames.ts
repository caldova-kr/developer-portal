import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { portalTranslationRef } from '../language';
import { FROM } from './relations';

/** A kind, a source or a relation in the user's words, or as the catalog calls it where there are none. */
export function useNames() {
  const { t } = useTranslationRef(portalTranslationRef);
  return (of: 'kinds' | 'relations', id: string) => {
    const source = of === 'kinds' && id.startsWith(FROM);
    const name = source ? id.slice(FROM.length) : id;
    const key = source ? `home.sources.${name}` : `graph.${of}.${name}`;
    const said = t(key as 'graph.kinds.component');
    return said === key ? name : said;
  };
}
