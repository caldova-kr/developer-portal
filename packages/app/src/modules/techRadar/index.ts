import { techRadarApiRef } from '@backstage-community/plugin-tech-radar';
import {
  ApiBlueprint,
  createFrontendModule,
} from '@backstage/frontend-plugin-api';
import { radar } from './radar';
import './radar.css';

// Replaces the plugin's own loader, which shows made-up sample data whenever its backend can't be read.
export const techRadarModule = createFrontendModule({
  pluginId: 'tech-radar',
  extensions: [
    ApiBlueprint.make({
      params: defineParams =>
        defineParams({
          api: techRadarApiRef,
          deps: {},
          factory: () => ({ load: async () => radar }),
        }),
    }),
  ],
});
