import {
  createContext,
  MutableRefObject,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ErrorPanel, Progress } from '@backstage/core-components';
import {
  appLanguageApiRef,
  discoveryApiRef,
  identityApiRef,
  useApi,
  useApiHolder,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import {
  CopilotChat,
  CopilotChatView,
  CopilotChatViewProps,
  CopilotKitProvider,
  ReactFrontendTool,
  useAgent,
  useAgentContext,
  useConfigureSuggestions,
  useCopilotKit,
  useFrontendTool,
} from '@copilotkit/react-core/v2';
import '@copilotkit/react-core/v2/styles.css';
import type {
  AssistantTool,
  AssistantToolContext,
  ConversationState,
} from '@internal/plugin-assistant-react';
import { z } from 'zod';
import { callTool, toCamelCase } from './callTool';
import { useConfirm } from './ConfirmDialog';
import { DESIGN, SCREEN_TOOL } from './design';
import { GeneratedScreen, ScreenContext } from './GeneratedScreen';
import { Place, suggestionsFor } from './place';
import { checkScreen } from './screenResults';
import { collapseScreens } from './screens';
import { queryCatalog, readScreen } from './tools';
import { assistantTranslationRef, Translate } from './translation';

const AGENT = 'portal';

/** The chat has a menu for attachments, and there are none. */
const NoMenu = () => null;
/** "Answering…" says enough. */
const NoReasoning = () => null;

const labelsIn = (t: Translate) => ({
  chatInputPlaceholder: t('chat.placeholder'),
  chatInputToolbarSendButtonLabel: t('chat.send'),
  chatInputToolbarStopButtonLabel: t('chat.stop'),
  assistantMessageToolbarCopyMessageLabel: t('chat.copy'),
  assistantMessageToolbarCopyCodeLabel: t('chat.copy'),
  assistantMessageToolbarCopyCodeCopiedLabel: t('chat.copied'),
  assistantMessageToolbarRegenerateLabel: t('chat.again'),
  userMessageToolbarCopyMessageLabel: t('chat.copy'),
  userMessageToolbarEditMessageLabel: t('chat.edit'),
  chatScrollToBottomLabel: t('chat.toBottom'),
  chatConnectingLabel: t('chat.connecting'),
  reasoningMessageThinkingLabel: t('chat.thinking'),
  welcomeMessageText: t('chat.welcome'),
  chatDisclaimerText: t('chat.disclaimer'),
});

/**
 * No pictures in answers: a document could tell the model to put what it read into a picture's address, and showing
 * the answer would send it there.
 */
export const PLAIN_ANSWERS = {
  markdownRenderer: {
    components: { img: ({ alt }: { alt?: string }) => <>{alt}</> },
  },
};

/** What the assistant is doing, in words. Tools of other plugins show by their own name. */
const DOING = {
  'catalog_query-catalog-entities': 'step.queryCatalog',
  'catalog_get-catalog-entity': 'step.readEntity',
  'catalog_get-catalog-model-description': 'step.readModel',
  search_query: 'step.search',
  'repositories_list-my-repositories': 'step.myRepositories',
  'repositories_get-repository-activity': 'step.activity',
  'scaffolder_list-scaffolder-tasks': 'step.tasks',
  'scaffolder_get-scaffolder-task-logs': 'step.logs',
  read_screen: 'step.readScreen',
  open_page: 'step.openPage',
  fill_template_form: 'step.fillForm',
  run_template: 'step.runTemplate',
  watch_task: 'step.watchTask',
  delete_repository: 'step.deleteRepository',
  search_company_docs: 'step.companyDocs',
} as const;

function Step({ name, status, result }: any) {
  const { t } = useTranslationRef(assistantTranslationRef);
  const finished = status === 'complete';
  const failed = finished && /^\{"error"/.test(String(result));
  return (
    <div className="portal-assistant-step" data-state={status}>
      {name in DOING ? t(DOING[name as keyof typeof DOING]) : name}
      {!finished && '…'}
      {failed && ` — ${t('step.retry')}`}
    </div>
  );
}

const renderTools = [
  {
    name: '*',
    args: z.any(),
    render: (props: any) => <Step {...props} />,
  },
];

const screenParameters = z.object({
  initialHeight: z.number().optional(),
  placeholderMessages: z.array(z.string()).optional(),
  css: z.string().optional(),
  html: z.string().optional(),
  jsFunctions: z.string().optional(),
  jsExpressions: z.array(z.string()).optional(),
});

interface Questions {
  /** The chat's own way of sending. It waits for the answer before, with the tools that one still uses. */
  submit: MutableRefObject<((text: string) => unknown) | undefined>;
  prompt: string | undefined;
  onAsked: () => void;
}

const QuestionsContext = createContext<Questions | undefined>(undefined);

/** The chat as it is, handing out its way of sending. Whoever asks does it through this, so there is one queue. */
function ChatView(props: CopilotChatViewProps) {
  const { onSubmitMessage } = props;
  const { submit, prompt, onAsked } = useContext(QuestionsContext)!;
  useEffect(() => {
    submit.current = onSubmitMessage;
    return () => {
      submit.current = undefined;
    };
  }, [onSubmitMessage, submit]);
  useEffect(() => {
    if (!prompt || !onSubmitMessage) return undefined;
    // Not at once: the chat around this has yet to choose its thread, and drops what was sent before.
    const timer = setTimeout(() => {
      onAsked();
      onSubmitMessage(prompt);
    });
    return () => clearTimeout(timer);
  }, [onAsked, onSubmitMessage, prompt]);
  return <CopilotChatView {...props} />;
}

/** What to ask here, while the conversation is empty. Also empties it for a new one. */
function Beginning(props: { place: Place | undefined; conversation: string }) {
  const { place, conversation } = props;
  const { t } = useTranslationRef(assistantTranslationRef);
  const { copilotkit } = useCopilotKit();
  const { agent, isReady } = useAgent({ agentId: AGENT });
  const shown = useRef(conversation);

  // The chat takes a new thread, but leaves the messages of the one before.
  useEffect(() => {
    if (shown.current === conversation) return;
    shown.current = conversation;
    const clear = () => {
      agent.setMessages([]);
      agent.setState({});
    };
    copilotkit.stopAgent({ agent: agent as any }); // two copies of the same type
    clear();
    // An answer still arriving would write the old messages back.
    Promise.resolve(agent.detachActiveRun?.()).then(clear, clear);
  }, [agent, conversation, copilotkit]);

  useConfigureSuggestions(
    {
      suggestions: suggestionsFor(place ?? { path: '/', label: '' }, t),
      available: 'before-first-message',
      consumerAgentId: AGENT,
    },
    [place?.path, t],
  );
  // They are worked out once, and there is no agent yet to work them out for.
  useEffect(() => {
    if (isReady) copilotkit.reloadSuggestions(AGENT);
  }, [conversation, copilotkit, isReady, place?.path, t]);
  return null;
}

type Failure = 'connect' | 'limit' | 'answer';

/** CopilotKit keeps failures to itself, and the chat would just go quiet. */
function whatFailed(event: {
  error: Error;
  code: string;
  context?: Record<string, any>;
}): Failure | undefined {
  if (event.context?.phase === 'replay') return undefined; // from an earlier time
  if (event.code === 'runtime_info_fetch_failed') {
    return 'connect';
  }
  if (!/^agent_(run|thread|connect)_/.test(event.code)) return undefined;
  return /\b429\b/.test(event.error.message) ? 'limit' : 'answer';
}

/** What the model is told and given besides the tools, and whether it is at work. */
function Working(props: {
  place: Place | undefined;
  failure: Failure | undefined;
  onRun: () => void;
}) {
  const { place, failure, onRun } = props;
  const { t } = useTranslationRef(assistantTranslationRef);
  const languageApi = useApi(appLanguageApiRef);
  const { agent } = useAgent({ agentId: AGENT }); // the one the chat uses
  useEffect(() => {
    const { unsubscribe } = agent.subscribe({ onRunInitialized: onRun });
    return unsubscribe;
  }, [agent, onRun]);
  useAgentContext({
    description:
      'The page of the portal the user has open: its address and what it is about.',
    value: place
      ? { path: place.path, entityRef: place.entityRef ?? null }
      : 'The user chose not to share it.',
  });
  useAgentContext({
    description: 'The language the user has the portal in.',
    value: languageApi.getLanguage().language,
  });
  // In place of CopilotKit's own tool of this name, which says it worked whatever happened.
  useFrontendTool({
    name: 'generateSandboxedUi',
    description: SCREEN_TOOL,
    parameters: screenParameters as any,
    webmcp: false,
    handler: checkScreen,
    render: () => <></>,
  });
  return (
    <>
      <div role="status" className="portal-assistant-status">
        {agent.isRunning ? t('working') : ''}
      </div>
      <div role="alert" className="portal-assistant-failure">
        {failure && t(`failure.${failure}`)}
      </div>
    </>
  );
}

const renderScreens = [
  {
    activityType: 'open-generative-ui',
    content: z.any(),
    render: ({
      content,
      message,
    }: {
      content: any;
      message: { id: string };
    }) => (
      <GeneratedScreen
        content={content}
        toolCallId={message.id.replace(/-activity$/, '')}
      />
    ),
  },
];

export function Chat(props: {
  tools: AssistantTool[];
  conversation: string;
  navigate: (path: string) => void;
  place: Place;
  prompt: string | undefined;
  onAsked: () => void;
}) {
  const { conversation, place, prompt, onAsked } = props;
  const { t } = useTranslationRef(assistantTranslationRef);
  const labels = useMemo(() => labelsIn(t), [t]);
  const [sharing, setSharing] = useState(true);
  const apis = useApiHolder();
  const tools = useMemo(
    () => props.tools.filter(tool => tool.available?.(apis) ?? true),
    [apis, props.tools],
  );
  const discovery = useApi(discoveryApiRef);
  const identity = useApi(identityApiRef);
  const { confirm, declineAll, dialog } = useConfirm();
  const [baseUrl, setBaseUrl] = useState<string>();
  const [error, setError] = useState<Error>();
  const [failure, setFailure] = useState<Failure>();
  const onRun = useCallback(() => setFailure(undefined), []);
  const onError = useCallback(
    (event: Parameters<typeof whatFailed>[0]) =>
      setFailure(before => whatFailed(event) ?? before),
    [],
  );
  useEffect(onRun, [conversation, onRun]);
  const submit: Questions['submit'] = useRef();
  const questions = useMemo(
    () => ({ submit, prompt, onAsked }),
    [onAsked, prompt],
  );

  useEffect(() => {
    discovery.getBaseUrl('assistant').then(setBaseUrl, setError);
  }, [discovery]);

  const navigate = useRef(props.navigate);
  navigate.current = props.navigate;
  const shared = useRef(sharing);
  shared.current = sharing;
  const current = useRef(conversation);
  current.current = conversation;
  const state = useRef<{ id: string; is: ConversationState }>();
  if (state.current?.id !== conversation) {
    state.current = {
      id: conversation,
      is: { internal: false, askedByScreen: false },
    };
  }
  useEffect(() => declineAll, [conversation, declineAll]);

  // A tool still at work when the user begins a new conversation has nobody to ask any more, and nothing to show.
  const contextNow = useCallback((): AssistantToolContext => {
    const began = current.current;
    const stale = () => current.current !== began;
    return {
      apis,
      conversation: state.current!.is,
      confirm: async request =>
        stale() ? { confirmed: false, typed: '' } : confirm(request),
      navigate: path => {
        if (stale()) return;
        collapseScreens();
        navigate.current(path);
      },
    };
  }, [apis, confirm]);

  const frontendTools = useMemo(
    () =>
      tools
        .filter(tool => sharing || tool !== readScreen)
        .map(
          (tool): ReactFrontendTool<any> => ({
            name: tool.name,
            description: tool.description,
            parameters: tool.parameters as any,
            webmcp: tool.webmcp ?? false,
            handler: async (args: unknown) =>
              tool === readScreen && !shared.current
                ? { error: 'The user chose not to share the screen' }
                : callTool(tool, args, contextNow()),
          }),
        ),
    [contextNow, sharing, tools],
  );

  // Screens start over when these change, so on nothing the user switches.
  const sandboxFunctions = useMemo(
    () => [
      {
        name: 'askAssistant',
        description:
          'Continue the conversation with this text as if the user had typed it.',
        parameters: z.object({ text: z.string().min(1).max(4000) }),
        handler: async (args: unknown) => {
          const text = (args as { text?: unknown })?.text;
          if (typeof text !== 'string' || !text.trim() || text.length > 4000) {
            return { error: 'text is missing or too long' };
          }
          if (!submit.current) return { error: 'Not ready yet' };
          collapseScreens();
          state.current!.is.askedByScreen = true;
          submit.current(text);
          return { asked: true };
        },
      },
      ...[...tools, queryCatalog]
        .filter(tool => tool.inGeneratedUi)
        .map(tool => ({
          name: toCamelCase(tool.name),
          description: tool.description,
          parameters: tool.parameters as any,
          handler: (args: unknown) => callTool(tool, args, contextNow()),
        })),
    ],
    [contextNow, tools],
  );

  const openGenerativeUI = useMemo(
    () => ({ sandboxFunctions, designSkill: DESIGN }),
    [sandboxFunctions],
  );
  const headers = useMemo(
    () => async (): Promise<Record<string, string>> => {
      const { token } = await identity.getCredentials();
      return token ? { authorization: `Bearer ${token}` } : {};
    },
    [identity],
  );
  const screens = useMemo(
    () => ({
      frameUrl: `${baseUrl}/frame`,
      ask: (text: string) => {
        // The person pressed it, but the error in it is the screen's.
        state.current!.is.askedByScreen = true;
        submit.current?.(text);
      },
    }),
    [baseUrl],
  );

  if (error) return <ErrorPanel error={error} />;
  if (!baseUrl) return <Progress />;
  return (
    <ScreenContext.Provider value={screens}>
      <CopilotKitProvider
        runtimeUrl={`${baseUrl}/copilotkit`}
        headers={headers}
        agentId={AGENT}
        frontendTools={frontendTools}
        renderActivityMessages={renderScreens as any}
        renderToolCalls={renderTools}
        openGenerativeUI={openGenerativeUI}
        onError={onError}
        enableInspector={false}
        showIntelligenceIndicator={false}
      >
        <Beginning
          place={sharing ? place : undefined}
          conversation={conversation}
        />
        <QuestionsContext.Provider value={questions}>
          <CopilotChat
            key={conversation} // a new one has a thread of its own
            agentId={AGENT}
            labels={labels}
            className="portal-assistant-chat"
            input={{ addMenuButton: NoMenu }}
            messageView={{
              reasoningMessage: NoReasoning as any,
              assistantMessage: PLAIN_ANSWERS as any,
            }}
            chatView={ChatView}
          />
        </QuestionsContext.Provider>
        <Working
          place={sharing ? place : undefined}
          failure={failure}
          onRun={onRun}
        />
        <div className="portal-assistant-place">
          <label>
            <input
              type="checkbox"
              checked={sharing}
              onChange={event => setSharing(event.target.checked)}
            />
            {t('sharing')} <b>{place.label}</b>
          </label>
        </div>
      </CopilotKitProvider>
      {dialog}
    </ScreenContext.Provider>
  );
}
