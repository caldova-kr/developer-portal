import techInsightsPlugin from '@backstage-community/plugin-tech-insights/alpha';
import {
  ApiBlueprint,
  appLanguageApiRef,
  createFrontendModule,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import { EntityCardBlueprint } from '@backstage/plugin-catalog-react/alpha';
import { portalTranslationRef, useLanguage } from '../language';

/** The checks and their Korean are in app-config.yaml. One that is not here shows in Korean. */
const ENGLISH: Record<string, { name: string; description: string }> = {
  license: {
    name: 'License',
    description: 'A LICENSE file tells others how they may use this code.',
  },
  codeowners: {
    name: 'Code owners',
    description:
      'With a CODEOWNERS file, somebody is asked to review each PR by itself.',
  },
  dependabot: {
    name: 'Dependency updates',
    description:
      'With .github/dependabot.yml, Dependabot opens a PR for each new version.',
  },
};

const { factory: apiFactory } = ApiBlueprint.dataRefs;

const api = techInsightsPlugin.getExtension('api:tech-insights').override({
  factory(original) {
    const { api: ref, deps, factory } = original().get(apiFactory);
    return [
      apiFactory({
        api: ref,
        deps: { ...deps, languageApi: appLanguageApiRef },
        factory: ({ languageApi, ...rest }: any) => {
          const client = factory(rest) as any;
          const runChecks = client.runChecks.bind(client);
          client.runChecks = async (...args: unknown[]) => {
            const results = await runChecks(...args);
            if (languageApi.getLanguage().language === 'ko') return results;
            return results.map((result: any) => ({
              ...result,
              check: { ...result.check, ...ENGLISH[result.check.id] },
            }));
          };
          return client;
        },
      }),
    ];
  },
});

const card = EntityCardBlueprint.make({
  name: 'scorecards',
  params: {
    loader: () =>
      import('@backstage-community/plugin-tech-insights').then(m => {
        const Card = () => {
          const { t } = useTranslationRef(portalTranslationRef);
          const { language } = useLanguage();
          return (
            <m.EntityTechInsightsScorecardCard
              key={language} // it asks for the checks once
              title={t('checks')}
              dense={false}
            />
          );
        };
        return <Card />;
      }),
  },
});

export const repositoryChecksModule = createFrontendModule({
  pluginId: 'tech-insights',
  extensions: [api, card],
});
