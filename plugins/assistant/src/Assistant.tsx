import {
  CSSProperties,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Progress } from '@backstage/core-components';
import {
  identityApiRef,
  useApi,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import { useTheme } from '@material-ui/core/styles';
import {
  assistantApiRef,
  AssistantTool,
} from '@internal/plugin-assistant-react';
import { placeOf } from './place';
import { onlyHere } from '@internal/plugin-screens';
import { ASSISTANT_ROOT } from './tools';
import { assistantTranslationRef } from './translation';
import './assistant.css';

// CopilotKit is large. Nobody loads it who does not open the assistant.
const Chat = lazy(() => import('./Chat').then(m => ({ default: m.Chat })));

const isWriting = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) &&
  !target.closest(`[${ASSISTANT_ROOT}]`);

export function Assistant({ tools }: { tools: AssistantTool[] }) {
  const { t } = useTranslationRef(assistantTranslationRef);
  const entry = useApi(assistantApiRef);
  const identity = useApi(identityApiRef);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { palette } = useTheme();
  const [signedIn, setSignedIn] = useState(false);
  const [mode, setMode] = useState<'closed' | 'panel' | 'full'>('closed');
  const [opened, setOpened] = useState(false);
  const [prompt, setPrompt] = useState<string>();
  const [conversation, setConversation] = useState(() => crypto.randomUUID());
  const open = mode !== 'closed';

  // This is next to the sign-in page, not behind it. The answer comes once someone has signed in.
  useEffect(() => {
    let mounted = true;
    identity.getBackstageIdentity().then(
      () => mounted && setSignedIn(true),
      () => {},
    );
    return () => {
      mounted = false;
    };
  }, [identity]);

  useEffect(
    () =>
      entry.subscribe(request => {
        setOpened(true);
        setMode(now => {
          if (now === 'closed') return 'panel';
          return request.toggle ? 'closed' : now;
        });
        if (request.prompt) setPrompt(request.prompt);
      }),
    [entry],
  );

  useEffect(() => {
    if (!signedIn) return undefined;
    const onKey = (event: KeyboardEvent) => {
      const shortcut =
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        !event.altKey &&
        event.key.toLowerCase() === 'i';
      if (!shortcut || isWriting(event.target)) return;
      event.preventDefault();
      entry.toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [entry, signedIn]);

  useEffect(() => {
    const { classList } = document.body;
    classList.toggle('portal-assistant-beside', mode === 'panel');
    return () => classList.remove('portal-assistant-beside');
  }, [mode]);

  // Before the next one, which can only give the focus back to a page that takes it again.
  const panel = useRef<HTMLElement>(null);
  useEffect(
    () =>
      mode === 'full' && panel.current ? onlyHere(panel.current) : undefined,
    [mode],
  );

  // Into the panel when it opens, and back to where the user was when it closes.
  const heading = useRef<HTMLHeadingElement>(null);
  const before = useRef<Element | null>(null);
  useEffect(() => {
    if (!open) return undefined;
    before.current = document.activeElement;
    heading.current?.focus();
    return () => {
      if (before.current instanceof HTMLElement) before.current.focus();
    };
  }, [open, signedIn]);

  const onAsked = useCallback(() => setPrompt(undefined), []);
  // A page the assistant opens should be seen.
  const show = useCallback(
    (path: string) => {
      setMode(now => (now === 'full' ? 'panel' : now));
      navigate(path);
    },
    [navigate],
  );

  if (!signedIn || !opened) return null;
  return (
    <aside
      ref={panel}
      {...{ [ASSISTANT_ROOT]: '' }}
      className={`portal-assistant${palette.type === 'dark' ? ' dark' : ''}`}
      style={
        {
          '--assistant-paper': palette.background.paper,
          '--assistant-text': palette.text.primary,
          '--assistant-muted': palette.text.secondary,
          '--assistant-border': palette.divider,
          '--assistant-accent': palette.primary.main,
        } as CSSProperties
      }
      aria-label={t('title')}
      data-mode={mode}
      hidden={!open}
    >
      <header className="portal-assistant-header">
        <h2 ref={heading} tabIndex={-1}>
          {t('title')}
        </h2>
        <button
          type="button"
          onClick={() => setConversation(crypto.randomUUID())}
        >
          {t('newConversation')}
        </button>
        <button
          type="button"
          onClick={() => setMode(mode === 'full' ? 'panel' : 'full')}
        >
          {t(mode === 'full' ? 'beside' : 'full')}
        </button>
        <button type="button" onClick={() => setMode('closed')}>
          {t('close')}
        </button>
      </header>
      <Suspense fallback={<Progress />}>
        <Chat
          tools={tools}
          conversation={conversation}
          navigate={show}
          place={placeOf(pathname, search, t)}
          prompt={prompt}
          onAsked={onAsked}
        />
      </Suspense>
    </aside>
  );
}
