import {
  ApiBlueprint,
  AppRootElementBlueprint,
  createExtensionInput,
  createFrontendPlugin,
  useApi,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import { useEntity } from '@backstage/plugin-catalog-react';
import { EntityIconLinkBlueprint } from '@backstage/plugin-catalog-react/alpha';
import ForumIcon from '@material-ui/icons/ForumOutlined';
import {
  assistantApiRef,
  AssistantToolBlueprint,
} from '@internal/plugin-assistant-react';
import { Assistant } from './Assistant';
import { AssistantEntry } from './AssistantEntry';
import { fillTemplateForm, openPage, readScreen } from './tools';
import { assistantTranslationRef } from './translation';

const panel = AppRootElementBlueprint.makeWithOverrides({
  inputs: {
    tools: createExtensionInput([AssistantToolBlueprint.dataRefs.tool]),
  },
  factory: (original, { inputs }) =>
    original({
      element: (
        <Assistant
          tools={inputs.tools.map(tool =>
            tool.get(AssistantToolBlueprint.dataRefs.tool),
          )}
        />
      ),
    }),
});

const entry = ApiBlueprint.make({
  name: 'entry',
  params: defineParams =>
    defineParams({
      api: assistantApiRef,
      deps: {},
      factory: () => new AssistantEntry(),
    }),
});

/** On the page of every entity, next to its other links. */
const askAboutEntity = EntityIconLinkBlueprint.make({
  name: 'ask',
  params: {
    filter: { kind: { $in: ['component', 'api', 'template', 'system'] } },
    useProps: () => {
      const assistant = useApi(assistantApiRef);
      const { t } = useTranslationRef(assistantTranslationRef);
      const { entity } = useEntity();
      const name = entity.metadata.title ?? entity.metadata.name;
      return {
        label: t('ask'),
        icon: <ForumIcon />,
        onClick: () => assistant.open(t('askAbout', { name })),
      };
    },
  },
});

export const assistantPlugin = createFrontendPlugin({
  pluginId: 'assistant',
  extensions: [
    panel,
    entry,
    askAboutEntity,
    AssistantToolBlueprint.make({
      name: 'read-screen',
      params: { tool: readScreen },
    }),
    AssistantToolBlueprint.make({
      name: 'open-page',
      params: { tool: openPage },
    }),
    AssistantToolBlueprint.make({
      name: 'fill-template-form',
      params: { tool: fillTemplateForm },
    }),
  ],
});
