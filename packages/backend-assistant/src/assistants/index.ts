import {
  coreServices,
  createBackendFeatureLoader,
} from '@backstage/backend-plugin-api';

/** AI Assistants, next to the assistant of today. It needs a database, so nothing of it is there until it is wanted. */
export const assistantsLoader = createBackendFeatureLoader({
  deps: { config: coreServices.rootConfig },
  loader({ config }) {
    if (!config.getOptionalBoolean('portal.assistants')) return [];
    return [
      import('./model'),
      import('./portal'),
      import('@drewswiredin/backstage-plugin-assistants-backend'),
      import('@internal/plugin-screens-backend'),
    ];
  },
});
