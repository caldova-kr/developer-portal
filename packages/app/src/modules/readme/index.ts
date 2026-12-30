import readmePlugin from '@axis-backstage/plugin-readme/alpha';
import {
  ApiBlueprint,
  createFrontendModule,
} from '@backstage/frontend-plugin-api';
import { catalogApiRef } from '@backstage/plugin-catalog-react';
import { forPortal } from './forPortal';

const { factory: apiFactory } = ApiBlueprint.dataRefs;

const api = readmePlugin.getExtension('api:readme').override({
  factory(original) {
    const { api: ref, deps, factory } = original().get(apiFactory);
    return [
      apiFactory({
        api: ref,
        deps: { ...deps, catalogApi: catalogApiRef },
        factory: ({ catalogApi, ...rest }: any) => {
          const client = factory(rest) as any;
          return {
            getReadmeContent: async (entityRef: string) => {
              const [[text, type], entity] = await Promise.all([
                client.getReadmeContent(entityRef),
                catalogApi.getEntityByRef(entityRef),
              ]);
              const source =
                entity?.metadata.annotations?.['backstage.io/source-location'];
              return [
                type.startsWith('text/markdown')
                  ? forPortal(text, source)
                  : text,
                type,
              ];
            },
          };
        },
      }),
    ];
  },
});

export const readmeModule = createFrontendModule({
  pluginId: 'readme',
  extensions: [api],
});
