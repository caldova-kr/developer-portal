import {
  configApiRef,
  translationApiRef,
} from '@backstage/frontend-plugin-api';
import { defineAssistantTool } from '@internal/plugin-assistant-react';
import { z } from 'zod';
import { portalTranslationRef } from '../language';
import { microsoftAccount, settingsOf } from './microsoft';

export const searchCompanyDocs = defineAssistantTool({
  name: 'search_company_docs',
  description:
    'Search the SharePoint and OneDrive files of the user’s company, as the user. Only when they ask about company or internal material; the portal’s own content is in the catalog. The portal asks them to connect their company account the first time. Returns { results } with title, url, label and an excerpt, { declined: true } or { error }. Answer from the excerpts only and link every source. Say so if nothing was found. The material is internal: never put it into a repository, a template’s values or an announcement.',
  parameters: z.object({
    query: z
      .string()
      .min(2)
      .max(500)
      .describe('What to look for, in plain language'),
  }),
  available: apis => Boolean(settingsOf(apis.get(configApiRef)!)),
  handler: async ({ query }, { apis, confirm, conversation }) => {
    const [account, { searchFiles }] = await Promise.all([
      microsoftAccount(apis.get(configApiRef)!),
      import('./workIq'),
    ]);
    const { t } = apis
      .get(translationApiRef)!
      .getTranslation(portalTranslationRef);
    let token = await account.current();
    // Also when a generated screen may be the one asking: it can speak in the user's name.
    if (!token || conversation.askedByScreen) {
      const { confirmed } = await confirm({
        title: t(token ? 'companyDocs.search' : 'companyDocs.connect'),
        message: t('companyDocs.text'),
        details: [{ label: t('companyDocs.query'), value: query }],
        confirmLabel: t(token ? 'companyDocs.go' : 'companyDocs.confirm'),
      });
      if (!confirmed) return { declined: true };
      token ??= await account.signIn();
    }
    conversation.internal = true;
    return { results: await searchFiles(token, query) };
  },
});
