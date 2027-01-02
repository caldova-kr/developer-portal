import { createFrontendModule } from '@backstage/frontend-plugin-api';
import { catalogEntityCreatePermission } from '@backstage/plugin-catalog-common/alpha';
import catalogImportPlugin from '@backstage/plugin-catalog-import/alpha';
import { RequirePermission } from '@backstage/plugin-permission-react';
import { portalTranslationRef } from '../language';

const page = catalogImportPlugin.getExtension('page:catalog-import').override({
  params: {
    title: portalTranslationRef('pages.register'),
    loader: async () => {
      const { RegisterPage } = await import('./RegisterPage');
      return (
        <RequirePermission permission={catalogEntityCreatePermission}>
          <RegisterPage />
        </RequirePermission>
      );
    },
  },
});

export const registerModule = createFrontendModule({
  pluginId: 'catalog-import',
  extensions: [page],
});
