import {
  coreExtensionData,
  createFrontendModule,
} from '@backstage/frontend-plugin-api';
import catalogPlugin from '@backstage/plugin-catalog/alpha';
import {
  EntityCardBlueprint,
  EntityContextMenuItemBlueprint,
  EntityHeaderLayoutBlueprint,
} from '@backstage/plugin-catalog-react/alpha';
import { portalTranslationRef } from '../language';
import { MenuContext } from './EntityHeader';

const { data, filterFunction } = EntityContextMenuItemBlueprint.dataRefs;

const page = catalogPlugin.getExtension('page:catalog/entity').override({
  *factory(original, { inputs }) {
    const output = original({
      params: { title: portalTranslationRef('pages.catalog') },
    });
    yield* output;
    const entries = inputs.contextMenuItems.map(item => ({
      node: item.node,
      data: item.get(data),
      filter: item.get(filterFunction) ?? (() => true),
    }));
    yield coreExtensionData.reactElement(
      <MenuContext.Provider value={entries}>
        {output.get(coreExtensionData.reactElement)}
      </MenuContext.Provider>,
    );
  },
});

const header = EntityHeaderLayoutBlueprint.make({
  name: 'portal',
  params: {
    loader: () => import('./EntityHeader').then(m => m.EntityHeader),
  },
});

const status = EntityCardBlueprint.make({
  name: 'status',
  params: {
    type: 'content',
    filter: {
      kind: 'component',
      'metadata.annotations.github.com/project-slug': { $exists: true },
    },
    loader: () => import('./StatusCard').then(m => <m.StatusCard />),
  },
});

export const entityPageModule = createFrontendModule({
  pluginId: 'catalog',
  extensions: [page, header, status],
});
