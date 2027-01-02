import readmePlugin from '@axis-backstage/plugin-readme/alpha';
import { Fragment, ReactNode } from 'react';
import {
  ApiBlueprint,
  coreExtensionData,
  createFrontendModule,
  githubAuthApiRef,
  translationApiRef,
} from '@backstage/frontend-plugin-api';
import { catalogApiRef } from '@backstage/plugin-catalog-react';
import { portalTranslationRef, useLanguage } from '../language';
import './readme.css';

const { factory: apiFactory } = ApiBlueprint.dataRefs;

const api = readmePlugin.getExtension('api:readme').override({
  factory(original) {
    const { api: ref, deps, factory } = original().get(apiFactory);
    return [
      apiFactory({
        api: ref,
        deps: {
          ...deps,
          catalogApi: catalogApiRef,
          translationApi: translationApiRef,
          githubApi: githubAuthApiRef,
        },
        factory: ({ catalogApi, translationApi, githubApi, ...rest }: any) => {
          const client = factory(rest) as any;
          return {
            getReadmeContent: async (entityRef: string) => {
              const [[text, type], entity] = await Promise.all([
                client.getReadmeContent(entityRef),
                catalogApi.getEntityByRef(entityRef),
              ]);
              if (!type.startsWith('text/markdown')) return [text, type];
              const { forPortal, picturesElsewhere, withPictures } =
                await import('./forPortal');
              const source =
                entity?.metadata.annotations?.['backstage.io/source-location'];
              const { t } = translationApi.getTranslation(portalTranslationRef);
              const readme = forPortal(text, source, name =>
                t(`callouts.${name}`),
              );
              const pictures = picturesElsewhere(readme);
              if (!pictures.length) return [readme, type];
              try {
                const { throughGithub } = await import('./throughGithub');
                // Not worth asking someone to sign in again for
                const token = await githubApi.getAccessToken('', {
                  optional: true,
                });
                const found = await throughGithub(pictures, token);
                return [withPictures(readme, found), type];
              } catch {
                return [readme, type]; // all there is to read, without them
              }
            },
          };
        },
      }),
    ];
  },
});

/** The card reads the README once, and its callouts are named then. */
const PerLanguage = ({ children }: { children: ReactNode }) => (
  <Fragment key={useLanguage().language}>{children}</Fragment>
);

const card = readmePlugin.getExtension('entity-card:readme').override({
  *factory(original) {
    const output = original();
    yield* output;
    yield coreExtensionData.reactElement(
      <PerLanguage>{output.get(coreExtensionData.reactElement)}</PerLanguage>,
    );
  },
});

export const readmeModule = createFrontendModule({
  pluginId: 'readme',
  extensions: [api, card],
});
