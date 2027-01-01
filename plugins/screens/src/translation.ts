import { createTranslationRef } from '@backstage/frontend-plugin-api';

/** In English. Their Korean is in translation.ko.ts, which has to have every one of them. */
export const screensTranslationRef = createTranslationRef({
  id: 'plugin.screens',
  messages: {
    title: 'A screen made by the assistant',
    making: 'Making the screen…',
    back: 'Back to the conversation',
    enlarge: 'Enlarge',
    broken: 'Part of this screen does not work.',
    askToFix: 'Ask for a fix',
    fix: 'The screen you just made has an error. Correct it and make it again, in the language that screen is in: {{error}}',
    unreachable: 'The screen could not be loaded.',
  },
  translations: { ko: () => import('./translation.ko') },
});
