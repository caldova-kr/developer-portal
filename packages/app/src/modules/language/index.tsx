import { useEffect } from 'react';
import {
  appLanguageApiRef,
  AppRootElementBlueprint,
  createFrontendModule,
  useApi,
} from '@backstage/frontend-plugin-api';
import { Settings } from 'luxon';

export { portalTranslationRef } from './ref';
export { inLanguage, useLanguage } from './useLanguage';
export { useSourceName } from './useSourceName';
export type { Text } from './useLanguage';

/** Tells browsers and screen readers which language the page is in, and plugins that write dates with Luxon. */
const PageLanguage = () => {
  const api = useApi(appLanguageApiRef);
  useEffect(() => {
    // Right when it changes: after the next render, the dates would already be written.
    const subscription = api.language$().subscribe(({ language }) => {
      document.documentElement.lang = language;
      Settings.defaultLocale = language;
    });
    return () => subscription.unsubscribe();
  }, [api]);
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
