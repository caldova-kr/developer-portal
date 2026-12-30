import { useEffect } from 'react';
import {
  AppRootElementBlueprint,
  createFrontendModule,
} from '@backstage/frontend-plugin-api';
import { Settings } from 'luxon';
import { useLanguage } from './useLanguage';

export { portalTranslationRef } from './ref';
export { inLanguage, useLanguage } from './useLanguage';
export type { Text } from './useLanguage';

/** Tells browsers and screen readers which language the page is in, and plugins that write dates with Luxon. */
const PageLanguage = () => {
  const { language } = useLanguage();
  useEffect(() => {
    document.documentElement.lang = language;
    Settings.defaultLocale = language;
  }, [language]);
  return null;
};

export const languageModule = createFrontendModule({
  pluginId: 'app',
  extensions: [
    AppRootElementBlueprint.make({
      name: 'language',
      params: { element: <PageLanguage /> },
    }),
  ],
});
