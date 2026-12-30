import {
  coreExtensionData,
  createFrontendModule,
} from '@backstage/frontend-plugin-api';
import catalogPlugin from '@backstage/plugin-catalog/alpha';
import {
  EntityContextMenuItemBlueprint,
  EntityHeaderLayoutBlueprint,
} from '@backstage/plugin-catalog-react/alpha';
import { MenuContext } from './EntityHeader';

const { data, filterFunction } = EntityContextMenuItemBlueprint.dataRefs;

const page = catalogPlugin.getExtension('page:catalog/entity').override({
  *factory(original, { inputs }) {
    const output = original();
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

export const entityPageModule = createFrontendModule({
  pluginId: 'catalog',
  extensions: [page, header],
});
