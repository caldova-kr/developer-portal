import {
  TechRadarComponent,
  techRadarApiRef,
} from '@backstage-community/plugin-tech-radar';
import techRadarPlugin from '@backstage-community/plugin-tech-radar/alpha';
import {
  ApiBlueprint,
  appLanguageApiRef,
  createFrontendModule,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import { Container, Text } from '@backstage/ui';
import { portalTranslationRef, useLanguage } from '../language';
import { radarIn } from './radar';
import './radar.css';

/** The plugin's own page, but its heading is one fixed text and it reads the radar only once. */
const RadarPage = () => {
  const { t } = useTranslationRef(portalTranslationRef);
  const { language } = useLanguage();
  return (
    <Container>
      <Text as="h2" variant="title-medium">
        {t('radar')}
      </Text>
      <TechRadarComponent key={language} />
    </Container>
  );
};

const page = techRadarPlugin.getExtension('page:tech-radar').override({
  params: {
    title: portalTranslationRef('pages.radar'),
    loader: async () => <RadarPage />,
  },
});

// Replaces the plugin's own loader, which shows made-up sample data whenever its backend can't be read.
const api = ApiBlueprint.make({
  params: defineParams =>
    defineParams({
      api: techRadarApiRef,
      deps: { languageApi: appLanguageApiRef },
      factory: ({ languageApi }) => ({
        load: async () => radarIn(languageApi.getLanguage().language),
      }),
    }),
});

export const techRadarModule = createFrontendModule({
  pluginId: 'tech-radar',
  extensions: [api, page],
});
