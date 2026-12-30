import { useCallback, useSyncExternalStore } from 'react';
import { appLanguageApiRef, useApi } from '@backstage/frontend-plugin-api';

/**
 * Longer content that is not a screen's words, such as the diagrams: both languages next to each other, so that
 * whoever changes one sees the other. A plain string is the same in both.
 */
export type Text = string | { ko: string; en: string };

export const inLanguage = (language: string, text: Text): string => {
  if (typeof text === 'string') return text;
  return language === 'ko' ? text.ko : text.en;
};

/** The language the portal is shown in, and the one to offer instead. */
export function useLanguage() {
  const api = useApi(appLanguageApiRef);
  const language = useSyncExternalStore(
    useCallback(
      onChange => {
        const subscription = api.language$().subscribe(onChange);
        return () => subscription.unsubscribe();
      },
      [api],
    ),
    () => api.getLanguage().language,
  );
  const say = useCallback(
    (text: Text) => inLanguage(language, text),
    [language],
  );
  const { languages } = api.getAvailableLanguages();
  const other = languages[(languages.indexOf(language) + 1) % languages.length];
  return {
    language,
    say,
    /** By its own name, for those who cannot read the current one. */
    otherName: new Intl.DisplayNames([other], { type: 'language' }).of(other)!,
    switchToOther: () => api.setLanguage(other),
    other,
  };
}
