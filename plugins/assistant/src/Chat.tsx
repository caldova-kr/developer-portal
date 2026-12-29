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
  discoveryApiRef,
  identityApiRef,
  useApi,
  useApiHolder,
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

const AGENT = 'portal';

/** The chat has a menu for attachments, and there are none. */
const NoMenu = () => null;
/** "답하는 중" says enough. */
const NoReasoning = () => null;

const LABELS = {
  chatInputPlaceholder: '무엇을 도와드릴까요?',
  chatInputToolbarSendButtonLabel: '보내기',
  chatInputToolbarStopButtonLabel: '멈추기',
  assistantMessageToolbarCopyMessageLabel: '복사',
  assistantMessageToolbarCopyCodeLabel: '복사',
  assistantMessageToolbarCopyCodeCopiedLabel: '복사됨',
  assistantMessageToolbarRegenerateLabel: '다시 답하기',
  userMessageToolbarCopyMessageLabel: '복사',
  userMessageToolbarEditMessageLabel: '고치기',
  chatScrollToBottomLabel: '맨 아래로',
  chatConnectingLabel: '연결하는 중…',
  reasoningMessageThinkingLabel: '생각하는 중…',
  welcomeMessageText: '포털에서 하려는 일을 말해 보세요',
  chatDisclaimerText:
    '틀릴 수 있습니다. 만들기와 지우기는 확인 창에서 승인해야 실행됩니다.',
};

/** What the assistant is doing, in words. Tools of other plugins show by their own name. */
const DOING: Record<string, string> = {
  'catalog_query-catalog-entities': '카탈로그 조회',
  'catalog_get-catalog-entity': '카탈로그 항목 읽기',
  'catalog_get-catalog-model-description': '카탈로그 구조 확인',
  search_query: '검색',
  'repositories_list-my-repositories': '내 리포지토리 확인',
  'repositories_get-repository-activity': '리포지토리 활동 읽기',
  'scaffolder_list-scaffolder-tasks': '실행 기록 확인',
  'scaffolder_get-scaffolder-task-logs': '실행 로그 읽기',
  read_screen: '지금 화면 읽기',
  open_page: '화면 열기',
  fill_template_form: '템플릿 양식 채우기',
  run_template: '템플릿 실행',
  watch_task: '진행 지켜보기',
  delete_repository: '리포지토리 삭제',
};

const renderTools = [
  {
    name: '*',
    args: z.any(),
    render: ({ name, status, result }: any) => {
      const finished = status === 'complete';
      const failed = finished && /^\{"error"/.test(String(result));
      return (
        <div className="portal-assistant-step" data-state={status}>
          {DOING[name] ?? name}
          {!finished && '…'}
          {failed && ' — 다시 시도'}
        </div>
      );
    },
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
      suggestions: suggestionsFor(place ?? { path: '/', label: '' }),
      available: 'before-first-message',
      consumerAgentId: AGENT,
    },
    [place?.path],
  );
  // They are worked out once, and there is no agent yet to work them out for.
  useEffect(() => {
    if (isReady) copilotkit.reloadSuggestions(AGENT);
  }, [conversation, copilotkit, isReady, place?.path]);
  return null;
}

/** CopilotKit keeps failures to itself, and the chat would just go quiet. */
function whatFailed(event: {
  error: Error;
  code: string;
  context?: Record<string, any>;
}): string | undefined {
  if (event.context?.phase === 'replay') return undefined; // from an earlier time
  if (event.code === 'runtime_info_fetch_failed') {
    return '어시스턴트에 연결하지 못했습니다. 잠시 뒤 새로 고쳐 주세요.';
  }
  if (!/^agent_(run|thread|connect)_/.test(event.code)) return undefined;
  return /\b429\b/.test(event.error.message)
    ? '짧은 시간에 너무 많이 물었습니다. 몇 분 뒤에 다시 물어봐 주세요.'
    : '답을 받지 못했습니다. 잠시 뒤 다시 물어봐 주세요.';
}

/** What the model is told and given besides the tools, and whether it is at work. */
function Working(props: {
  place: Place | undefined;
  failure: string | undefined;
  onRun: () => void;
}) {
  const { place, failure, onRun } = props;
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
        {agent.isRunning ? '답하는 중…' : ''}
      </div>
      <div role="alert" className="portal-assistant-failure">
        {failure}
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
  const { tools, conversation, place, prompt, onAsked } = props;
  const [sharing, setSharing] = useState(true);
  const apis = useApiHolder();
  const discovery = useApi(discoveryApiRef);
  const identity = useApi(identityApiRef);
  const { confirm, declineAll, dialog } = useConfirm();
  const [baseUrl, setBaseUrl] = useState<string>();
  const [error, setError] = useState<Error>();
  const [failure, setFailure] = useState<string>();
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
  useEffect(() => declineAll, [conversation, declineAll]);

  // A tool still at work when the user begins a new conversation has nobody to ask any more, and nothing to show.
  const contextNow = useCallback((): AssistantToolContext => {
    const began = current.current;
    const stale = () => current.current !== began;
    return {
      apis,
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
          if (!submit.current) return { error: '아직 준비되지 않았습니다' };
          collapseScreens();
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
      ask: (text: string) => submit.current?.(text),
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
            labels={LABELS}
            className="portal-assistant-chat"
            input={{ addMenuButton: NoMenu }}
            messageView={{ reasoningMessage: NoReasoning as any }}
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
            지금 화면 함께 알려 주기: <b>{place.label}</b>
          </label>
        </div>
      </CopilotKitProvider>
      {dialog}
    </ScreenContext.Provider>
  );
}
