import { PropsWithChildren, useEffect } from 'react';
import { stringifyEntityRef } from '@backstage/catalog-model';
import {
  ApiBlueprint,
  createFrontendModule,
  createFrontendPlugin,
  useApi,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import { AppRootWrapperBlueprint } from '@backstage/plugin-app-react';
import { useEntity } from '@backstage/plugin-catalog-react';
import { EntityIconLinkBlueprint } from '@backstage/plugin-catalog-react/alpha';
import {
  AssistantClientToolBlueprint,
  usePanelControl,
} from '@drewswiredin/backstage-plugin-assistants';
import assistantsPlugin, {
  assistantsPanelModule,
} from '@drewswiredin/backstage-plugin-assistants/alpha';
import {
  assistantApiRef,
  AssistantEntry,
} from '@internal/plugin-assistant-react';
import { screensModule } from '@internal/plugin-screens/assistants';
import ForumIcon from '@material-ui/icons/ForumOutlined';
import { portalTranslationRef } from '../language';
import { portalTools } from './portalTools';

const isWriting = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) &&
  !target.closest('[data-assistants-panel]');

/** The portal's own ways in, led to the panel: the menu, the home page, the pages of entities, and ⌘I. */
function WaysIn({ children }: PropsWithChildren<{}>) {
  const entry = useApi(assistantApiRef);
  const panel = usePanelControl();
  useEffect(
    () => entry.subscribe(({ prompt }) => panel?.open({ prompt })),
    [entry, panel],
  );
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const shortcut =
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        !event.altKey &&
        event.key.toLowerCase() === 'i';
      if (!shortcut || isWriting(event.target)) return;
      event.preventDefault();
      entry.open();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [entry]);
  return <>{children}</>;
}

const waysIn = createFrontendModule({
  pluginId: 'app',
  extensions: [
    AppRootWrapperBlueprint.make({
      name: 'assistant-ways-in',
      params: { component: WaysIn },
    }),
  ],
});

/** In place of the plugin of before, under the same name: what the rest of the portal opens the assistant with. */
const entryPlugin = createFrontendPlugin({
  pluginId: 'assistant',
  extensions: [
    ApiBlueprint.make({
      name: 'entry',
      params: defineParams =>
        defineParams({
          api: assistantApiRef,
          deps: {},
          factory: () => new AssistantEntry(),
        }),
    }),
    EntityIconLinkBlueprint.make({
      name: 'ask',
      params: {
        filter: { kind: { $in: ['component', 'api', 'template', 'system'] } },
        useProps: () => {
          const assistant = useApi(assistantApiRef);
          const { t } = useTranslationRef(portalTranslationRef);
          const { entity } = useEntity();
          const name = entity.metadata.title ?? entity.metadata.name;
          // The model is not told of the page, so the question says which entity it is about.
          const ref = stringifyEntityRef(entity);
          return {
            label: t('home.ask'),
            icon: <ForumIcon />,
            onClick: () => assistant.open(t('askAbout', { name, ref })),
          };
        },
      },
    }),
  ],
});

const toolsModule = createFrontendModule({
  pluginId: 'assistants',
  extensions: portalTools.map(tool =>
    AssistantClientToolBlueprint.make({
      name: tool.name.replace(/_+/g, '-'),
      params: defineParams => defineParams(tool),
    }),
  ),
});

const titles = createFrontendModule({
  pluginId: 'assistants',
  extensions: [
    (assistantsPlugin as any).getExtension('page:assistants').override({
      params: { title: portalTranslationRef('pages.conversations') },
    }),
  ],
});

export const features = [
  assistantsPlugin,
  // Inside the panel's wrapper, which is where its controls are
  waysIn,
  assistantsPanelModule,
  entryPlugin,
  screensModule,
  toolsModule,
  titles,
];
