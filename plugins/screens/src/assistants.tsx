import { useEffect, useMemo, useRef, useState } from 'react';
import { useAui } from '@assistant-ui/react';
import {
  createFrontendModule,
  discoveryApiRef,
  useApi,
  useApiHolder,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import {
  AssistantClientToolBlueprint,
  ClientToolRenderProps,
} from '@drewswiredin/backstage-plugin-assistants';
import { useNavigate } from 'react-router-dom';
import { callTool, toCamelCase } from './callTool';
import { contentFrom, Progress, ScreenArgs } from './content';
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
import { screensTranslationRef } from './translation';

// Everything that knows of AI Assistants is in this file.

export function Screen(props: ClientToolRenderProps<any, unknown>) {
  const { args, status, result, addResult, toolCallId } = props;
  const apis = useApiHolder();
  const discovery = useApi(discoveryApiRef);
  // Kept aside, because these may be others on every page, and a screen starts over when its functions change.
  const current = { aui: useAui(), navigate: useNavigate(), addResult };
  const now = useRef(current);
  now.current = current;
  const { t } = useTranslationRef(screensTranslationRef);
  const [baseUrl, setBaseUrl] = useState<string>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    discovery.getBaseUrl('screens').then(setBaseUrl, () => setFailed(true));
  }, [discovery]);

  let progress: Progress = 'complete';
  if (status.type === 'running') progress = 'writing';
  if (status.type === 'incomplete') progress = 'stopped';
  // Not one from an earlier conversation. Answering for that would set the model to work again, unasked.
  const [live] = useState(
    () =>
      progress === 'writing' || now.current.aui.thread().getState().isRunning,
  );
  const waiting = live && progress === 'complete' && result === undefined;
  useEffect(() => {
    if (!waiting) return undefined;
    // So would an answer that comes after the user stopped the turn.
    let wanted = true;
    const asked = now.current.aui
      .thread()
      .getState()
      .messages.filter(m => m.role === 'user');
    checkScreen(toolCallId, asked.at(-1)?.id ?? '').then(answer => {
      if (wanted) now.current.addResult(answer);
    });
    return () => {
      wanted = false;
    };
  }, [toolCallId, waiting]);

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

  if (failed) return <div role="alert">{t('unreachable')}</div>;
  if (!baseUrl) return null;
  return (
    <ScreenContext.Provider value={screens}>
      <GeneratedScreen
        content={contentFrom((args ?? {}) as ScreenArgs, progress)}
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
