import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { portalTranslationRef } from './ref';

/** Where repositories of others come from. A new one goes by its own name until it has one under home.sources. */
export function useSourceName() {
  const { t } = useTranslationRef(portalTranslationRef);
  return (source: string) => {
    const key = `home.sources.${source}`;
    const said = t(key as 'home.sources.microsoft');
    return said === key ? source : said;
  };
}
