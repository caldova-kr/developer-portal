import { announcementsTranslationRef } from '@backstage-community/plugin-announcements-react';
import { coreComponentsTranslationRef } from '@backstage/core-components/alpha';
import {
  createFrontendModule,
  createTranslationMessages,
  createTranslationResource,
  TranslationRef,
} from '@backstage/frontend-plugin-api';
import { apiDocsTranslationRef } from '@backstage/plugin-api-docs/alpha';
import { TranslationBlueprint } from '@backstage/plugin-app-react';
import { catalogTranslationRef } from '@backstage/plugin-catalog/alpha';
import { catalogGraphTranslationRef } from '@backstage/plugin-catalog-graph/alpha';
import { catalogImportTranslationRef } from '@backstage/plugin-catalog-import/alpha';
import { catalogReactTranslationRef } from '@backstage/plugin-catalog-react/alpha';
import { orgTranslationRef } from '@backstage/plugin-org/alpha';
import { scaffolderTranslationRef } from '@backstage/plugin-scaffolder/alpha';
import { scaffolderReactTranslationRef } from '@backstage/plugin-scaffolder-react/alpha';
import { searchTranslationRef } from '@backstage/plugin-search/alpha';
import { userSettingsTranslationRef } from '@backstage/plugin-user-settings/alpha';

const korean = <TMessages extends { [key in string]: string }>(
  name: keyof typeof import('./messages'),
  ref: TranslationRef<string, TMessages>,
) =>
  TranslationBlueprint.make({
    name: `ko-${ref.id}`,
    params: {
      resource: createTranslationResource({
        ref,
        translations: {
          ko: async () => ({
            default: createTranslationMessages({
              ref,
              full: false,
              messages: (await import('./messages'))[name] as any,
            }),
          }),
        },
      }),
    },
  });

export const koreanModule = createFrontendModule({
  pluginId: 'app',
  extensions: [
    korean('announcements', announcementsTranslationRef),
    korean('apiDocs', apiDocsTranslationRef),
    korean('catalog', catalogTranslationRef),
    korean('catalogGraph', catalogGraphTranslationRef),
    korean('catalogImport', catalogImportTranslationRef),
    korean('catalogReact', catalogReactTranslationRef),
    korean('core', coreComponentsTranslationRef),
    korean('org', orgTranslationRef),
    korean('scaffolder', scaffolderTranslationRef),
    korean('scaffolderReact', scaffolderReactTranslationRef),
    korean('search', searchTranslationRef),
    korean('userSettings', userSettingsTranslationRef),
  ],
});
