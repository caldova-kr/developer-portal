import { createFrontendModule } from '@backstage/frontend-plugin-api';
import { EntityCardBlueprint } from '@backstage/plugin-catalog-react/alpha';

/** The plugin's card under a Korean title, with the reason for each check. The checks are in app-config.yaml. */
export const repositoryChecksModule = createFrontendModule({
  pluginId: 'tech-insights',
  extensions: [
    EntityCardBlueprint.make({
      name: 'scorecards',
      params: {
        loader: () =>
          import('@backstage-community/plugin-tech-insights').then(m => (
            <m.EntityTechInsightsScorecardCard
              title="리포지토리 점검"
              dense={false}
            />
          )),
      },
    }),
  ],
});
