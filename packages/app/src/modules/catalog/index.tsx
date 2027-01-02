import {
  coreExtensionData,
  createFrontendModule,
} from '@backstage/frontend-plugin-api';
import catalogPlugin from '@backstage/plugin-catalog/alpha';
import { portalTranslationRef } from '../language';

const page = catalogPlugin.getExtension('page:catalog').override({
  factory: (original, { config, inputs }) =>
    original({
      params: {
        title: portalTranslationRef('pages.catalog'),
        loader: async () => {
          const { CatalogPage } = await import('./CatalogPage');
          return (
            <CatalogPage
              pagination={config.pagination}
              exportSettings={
                // Exporters from extensions are left out: the plugin keeps that input to itself
                config.exportSettings?.enabled
                  ? config.exportSettings
                  : undefined
              }
              filters={inputs.filters.map(filter =>
                filter.get(coreExtensionData.reactElement),
              )}
            />
          );
        },
      },
    }),
});

export const catalogModule = createFrontendModule({
  pluginId: 'catalog',
  extensions: [page],
});
