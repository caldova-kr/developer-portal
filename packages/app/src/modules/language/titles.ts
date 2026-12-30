import {
  createFrontendModule,
  FrontendModule,
} from '@backstage/frontend-plugin-api';
import announcementsPlugin from '@backstage-community/plugin-announcements/alpha';
import apiDocsPlugin from '@backstage/plugin-api-docs/alpha';
import catalogPlugin from '@backstage/plugin-catalog/alpha';
import catalogGraphPlugin from '@backstage/plugin-catalog-graph/alpha';
import catalogImportPlugin from '@backstage/plugin-catalog-import/alpha';
import scaffolderPlugin from '@backstage/plugin-scaffolder/alpha';
import userSettingsPlugin from '@backstage/plugin-user-settings/alpha';
import { portalTranslationRef } from './ref';

type Key = keyof typeof portalTranslationRef.T;

/** A title in app-config.yaml would be the same in every language, so these are set here. */
function titled(
  pluginId: string,
  plugin: { getExtension: (id: any) => any },
  titles: Record<string, Key>,
): FrontendModule {
  return createFrontendModule({
    pluginId,
    extensions: Object.entries(titles).map(([id, key]) =>
      plugin
        .getExtension(id)
        .override({ params: { title: portalTranslationRef(key) } }),
    ),
  });
}

// The title of page:catalog/entity is in modules/entityPage, and that of page:tech-radar in modules/techRadar.
export const titleModules = [
  titled('catalog', catalogPlugin, {
    'page:catalog': 'pages.catalog',
    'entity-content:catalog/overview': 'pages.overview',
  }),
  titled('scaffolder', scaffolderPlugin, {
    'page:scaffolder': 'pages.create',
    'sub-page:scaffolder/templates': 'pages.templates',
    'sub-page:scaffolder/tasks': 'pages.tasks',
    'sub-page:scaffolder/actions': 'pages.actions',
    'sub-page:scaffolder/editor': 'pages.editor',
    'sub-page:scaffolder/templating-extensions': 'pages.functions',
  }),
  titled('api-docs', apiDocsPlugin, {
    'page:api-docs': 'pages.apis',
    'entity-content:api-docs/apis': 'pages.apis',
    'entity-content:api-docs/definition': 'pages.definition',
  }),
  titled('catalog-graph', catalogGraphPlugin, {
    'page:catalog-graph': 'pages.graph',
  }),
  titled('catalog-import', catalogImportPlugin, {
    'page:catalog-import': 'pages.register',
  }),
  titled('announcements', announcementsPlugin, {
    'page:announcements': 'pages.announcements',
  }),
  titled('user-settings', userSettingsPlugin, {
    'page:user-settings': 'pages.settings',
    'sub-page:user-settings/general': 'pages.general',
    'sub-page:user-settings/auth-providers': 'pages.accounts',
    'sub-page:user-settings/feature-flags': 'pages.experiments',
  }),
];
