import { createFrontendModule } from '@backstage/frontend-plugin-api';
import { AssistantToolBlueprint } from '@internal/plugin-assistant-react';
import { deleteRepository, runTemplate, watchTask } from './tools';

/** What only this portal's assistant can do. */
export const assistantToolsModule = createFrontendModule({
  pluginId: 'assistant',
  extensions: [
    AssistantToolBlueprint.make({
      name: 'run-template',
      params: { tool: runTemplate },
    }),
    AssistantToolBlueprint.make({
      name: 'watch-task',
      params: { tool: watchTask },
    }),
    AssistantToolBlueprint.make({
      name: 'delete-repository',
      params: { tool: deleteRepository },
    }),
  ],
});
