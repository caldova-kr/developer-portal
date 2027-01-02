import { createBackendModule } from '@backstage/backend-plugin-api';
import {
  Entity,
  getCompoundEntityRef,
  parseEntityRef,
} from '@backstage/catalog-model';
import {
  CatalogProcessor,
  catalogProcessingExtensionPoint,
  processingResult,
} from '@backstage/plugin-catalog-node';

/**
 * Backstage writes which template something was made from in its spec, and leaves it there. As a relation, both sides
 * know of it, and so does whatever reads relations: the map, the entity pages, the assistant.
 */
export const scaffoldedFrom: CatalogProcessor = {
  getProcessorName: () => 'ScaffoldedFromProcessor',
  async postProcessEntity(entity: Entity, _location, emit) {
    const template = entity.spec?.scaffoldedFrom;
    if (typeof template !== 'string') return entity;
    const source = getCompoundEntityRef(entity);
    let target;
    try {
      target = parseEntityRef(template, {
        defaultKind: 'Template',
        defaultNamespace: source.namespace,
      });
    } catch {
      return entity; // written by hand, and not a reference
    }
    emit(processingResult.relation({ source, type: 'scaffoldedFrom', target }));
    emit(
      processingResult.relation({
        source: target,
        type: 'scaffolderOf',
        target: source,
      }),
    );
    return entity;
  },
};

export default createBackendModule({
  pluginId: 'catalog',
  moduleId: 'scaffolded-from',
  register({ registerInit }) {
    registerInit({
      deps: { catalog: catalogProcessingExtensionPoint },
      async init({ catalog }) {
        catalog.addProcessor(scaffoldedFrom);
      },
    });
  },
});
