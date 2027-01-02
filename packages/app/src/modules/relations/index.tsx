import { ComponentProps, ReactElement } from 'react';
import {
  ApiBlueprint,
  coreExtensionData,
  createFrontendModule,
  ExtensionBoundary,
  PageLayout,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import {
  ALL_RELATION_PAIRS,
  ALL_RELATIONS,
  catalogGraphApiRef,
  DefaultCatalogGraphApi,
} from '@backstage/plugin-catalog-graph';
import catalogGraphPlugin from '@backstage/plugin-catalog-graph/alpha';
import { useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { portalTranslationRef } from '../language';
import { RelationsMap } from './RelationsMap';

/** The plugin's page is about one entity. Without one in the address, this shows all of them. */
const RelationsPage = ({
  background,
  icon,
  ofOne,
}: {
  background: string[];
  icon: ComponentProps<typeof PageLayout>['icon'];
  ofOne: ReactElement;
}) => {
  const { t } = useTranslationRef(portalTranslationRef);
  const [query] = useSearchParams();
  if ([...query.keys()].some(key => key.startsWith('rootEntityRefs'))) {
    return ofOne;
  }
  return (
    <PageLayout title={t('pages.graph')} icon={icon}>
      <RelationsMap background={background} />
    </PageLayout>
  );
};

const page = catalogGraphPlugin.getExtension('page:catalog-graph').override({
  configSchema: { background: z.array(z.string()).default([]) },
  *factory(originalFactory, { config, node }) {
    const original = originalFactory({
      params: { title: portalTranslationRef('pages.graph') },
    });
    yield* original;
    yield coreExtensionData.reactElement(
      <ExtensionBoundary node={node}>
        <RelationsPage
          background={config.background}
          icon={node.spec.plugin.icon}
          ofOne={original.get(coreExtensionData.reactElement)}
        />
      </ExtensionBoundary>,
    );
  },
});

// From the scaffolder-relation-processor in packages/backend. The plugin leaves out relations it has not been told of.
const MADE: [string, string] = ['scaffolderOf', 'scaffoldedFrom'];

const api = ApiBlueprint.make({
  params: defineParams =>
    defineParams({
      api: catalogGraphApiRef,
      deps: {},
      factory: () =>
        new DefaultCatalogGraphApi({
          knownRelations: [...ALL_RELATIONS, ...MADE],
          knownRelationPairs: [...ALL_RELATION_PAIRS, MADE],
          defaultRelationTypes: { exclude: [] },
        }),
    }),
});

export const relationsModule = createFrontendModule({
  pluginId: 'catalog-graph',
  extensions: [api, page],
});
