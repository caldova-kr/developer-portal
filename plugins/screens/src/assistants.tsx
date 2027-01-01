import { useEffect, useMemo, useRef, useState } from 'react';
import { useAui } from '@assistant-ui/react';
import {
  createFrontendModule,
  discoveryApiRef,
  useApi,
  useApiHolder,
} from '@backstage/frontend-plugin-api';
import {
  AssistantClientToolBlueprint,
  ClientToolRenderProps,
} from '@drewswiredin/backstage-plugin-assistants';
import { useNavigate } from 'react-router-dom';
import { callTool, toCamelCase } from './callTool';
import { contentFrom, ScreenArgs } from './content';
import { DESIGN, SCREEN_TOOL } from './design';
import {
  askAssistant,
  fillTemplateForm,
  openPage,
  queryCatalog,
} from './functions';
import { GeneratedScreen, ScreenContext } from './GeneratedScreen';
import { checkScreen } from './screenResults';
import { collapseScreens } from './screens';

// Everything that knows of AI Assistants is in this file.

export function Screen(props: ClientToolRenderProps<any, unknown>) {
  const { args, status, result, addResult, toolCallId } = props;
  const apis = useApiHolder();
  const discovery = useApi(discoveryApiRef);
  // Kept aside, because these may be others on every page, and a screen starts over when its functions change.
  const current = { aui: useAui(), navigate: useNavigate() };
  const now = useRef(current);
  now.current = current;
  const [baseUrl, setBaseUrl] = useState<string>();
  useEffect(() => {
    discovery.getBaseUrl('screens').then(setBaseUrl);
  }, [discovery]);

  const writing = status.type === 'running';
  // Not one from an earlier conversation. Answering for that would set the model to work again, unasked.
  const [live] = useState(
    () => writing || now.current.aui.thread().getState().isRunning,
  );
  const answered = useRef(false);
  const finished =
    live && !writing && status.type !== 'incomplete' && result === undefined;
  useEffect(() => {
    if (!finished || answered.current) return;
    answered.current = true;
    const asked = now.current.aui
      .thread()
      .getState()
      .messages.filter(m => m.role === 'user');
    checkScreen(toolCallId, asked.at(-1)?.id ?? '').then(addResult);
  }, [addResult, finished, toolCallId]);

  const ask = useMemo(
    () => (text: string) => {
      collapseScreens();
      now.current.aui.thread().append(text);
      return true;
    },
    [],
  );
  const functions = useMemo(() => {
    const context = {
      apis,
      navigate: (path: string) => {
        collapseScreens();
        now.current.navigate(path);
      },
    };
    return [askAssistant(ask), openPage, fillTemplateForm, queryCatalog].map(
      fn => ({
        name: toCamelCase(fn.name),
        handler: (given: unknown) => callTool(fn, given, context),
      }),
    );
  }, [apis, ask]);
  const screens = useMemo(
    () => ({ frameUrl: `${baseUrl}/frame`, ask }),
    [ask, baseUrl],
  );

  if (!baseUrl) return null;
  return (
    <ScreenContext.Provider value={screens}>
      <GeneratedScreen
        content={contentFrom((args ?? {}) as ScreenArgs, writing)}
        toolCallId={toolCallId}
        functions={functions}
        live={live}
      />
    </ScreenContext.Provider>
  );
}

const text = { type: 'string' };

export const showScreen = {
  name: 'ui__show_screen',
  title: 'Screen',
  description: `${SCREEN_TOOL}\n\n${DESIGN}`,
  inputSchema: {
    type: 'object',
    properties: {
      initialHeight: { type: 'number' },
      css: text,
      html: text,
      jsFunctions: text,
      jsExpressions: { type: 'array', items: text },
    },
    required: ['css', 'html', 'jsFunctions', 'jsExpressions'],
    additionalProperties: false,
  },
  attributes: { readOnly: true },
  // Without `execute`: the screen itself answers, when it is known to work.
  render: Screen,
};

/** Gives AI Assistants the tool that draws screens. Its backend half is plugin-screens-backend. */
export const screensModule = createFrontendModule({
  pluginId: 'assistants',
  extensions: [
    AssistantClientToolBlueprint.make({
      name: 'show-screen',
      params: defineParams => defineParams(showScreen),
    }),
  ],
});
