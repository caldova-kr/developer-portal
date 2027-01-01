import { createFrontendFeatureLoader } from '@backstage/frontend-plugin-api';

/** One assistant or the other. People load only the one they get. */
export const assistantLoader = createFrontendFeatureLoader({
  async loader({ config }) {
    if (config.getOptionalBoolean('portal.assistants')) {
      const { features } = await import('./features');
      return features;
    }
    const [{ default: plugin }, { assistantToolsModule }] = await Promise.all([
      import('@internal/plugin-assistant'),
      import('../assistantTools'),
    ]);
    return [plugin, assistantToolsModule];
  },
});
