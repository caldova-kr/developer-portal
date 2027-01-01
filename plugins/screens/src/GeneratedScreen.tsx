import {
  createContext,
  CSSProperties,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import Websandbox from '@jetbrains/websandbox';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { Theme, useTheme } from '@material-ui/core/styles';
import { themeVariables } from './design';
import { KIT } from './kit';
import { screenResults } from './screenResults';
import {
  collapseOnEscape,
  collapseScreens,
  listenToFrame,
  onlyHere,
  SCREEN,
} from './screens';
import { screensTranslationRef } from './translation';
import './screen.css';

const MAX_HEIGHT = 1600;

/** What the model has written of a screen so far. */
export interface ScreenContent {
  initialHeight?: number;
  generating?: boolean;
  css?: string;
  cssComplete?: boolean;
  html?: string[];
  htmlComplete?: boolean;
  jsFunctions?: string;
  jsFunctionsComplete?: boolean;
  jsExpressions?: string[];
}

export interface ScreenFunction {
  name: string;
  handler: (args: any) => unknown;
}

export const ScreenContext = createContext<{
  frameUrl: string;
  ask: (text: string) => unknown;
}>({ frameUrl: '', ask: () => undefined });

const js = JSON.stringify;

/** Runs in the frame, before anything generated does. */
const PREPARE = `(() => {
  const remote = Websandbox.default?.connection.remote ?? Websandbox.connection.remote;
  window.Websandbox = Websandbox.default ?? Websandbox;
  const tell = message => remote.reportError(String(message).slice(0, 300));
  // Browsers say this when a size changes while sizes are watched. Nothing is wrong with the screen.
  addEventListener('error', e => /^ResizeObserver loop/.test(e.message) || tell(e.message));
  addEventListener('unhandledrejection', e => tell(e.reason?.message ?? e.reason));
  addEventListener('securitypolicyviolation', e => tell('Blocked by the sandbox: ' + e.effectiveDirective + ' ' + e.blockedURI));
  for (const id of ['theme', 'given', 'page']) {
    const style = document.createElement('style');
    style.id = 'portal-' + id;
    document.head.append(style);
  }
  document.getElementById('portal-page').textContent = 'html,body{height:auto!important;min-height:0!important;color:var(--text)}html{background:var(--bg)!important}body{background:transparent!important}';
  let last = 0;
  new ResizeObserver(() => {
    const height = Math.ceil(document.body.getBoundingClientRect().height);
    if (Math.abs(height - last) > 2) remote.reportHeight(last = height);
  }).observe(document.body);
})()`;

const setTheme = (palette: Theme['palette']) =>
  `document.getElementById('portal-theme').textContent = ${js(
    `:root{${themeVariables(palette)}}`,
  )}`;

/** The conversation's, which need not be the portal's. The model is asked to give it. */
export function languageOf(html: string): string {
  const { body } = new DOMParser().parseFromString(html, 'text/html');
  const given = body.querySelector('[lang]')?.getAttribute('lang');
  return given || (/[가-힣]/.test(body.textContent ?? '') ? 'ko' : 'en');
}

const setPage = (html: string, css: string, final: boolean) => `(() => {
  const page = new DOMParser().parseFromString(${js(html)}, 'text/html');
  document.getElementById('portal-given').textContent =
    ${js(
      css,
    )} + [...page.querySelectorAll('style')].map(s => s.textContent).join('\\n');
  page.querySelectorAll('style').forEach(s => s.remove());
  document.body.innerHTML = page.body.innerHTML;
  document.documentElement.lang = ${js(languageOf(html))};
  if (${final}) document.body.querySelectorAll('script').forEach(old => {
    const script = document.createElement('script');
    script.textContent = old.textContent;
    old.replaceWith(script);
  });
})()`;

/**
 * A screen the model wrote, running in the frame that assistant-backend serves. CopilotKit's own renderer puts the
 * code into the portal's page policy, which refuses inline scripts, so this one takes its place.
 */
export function GeneratedScreen(props: {
  content: ScreenContent;
  toolCallId: string;
  /** What its code can call, by name. The screen starts over when this changes. */
  functions: readonly ScreenFunction[];
  /** Whether someone waits for how it turns out. Not so for one from earlier, shown again. */
  live?: boolean;
}) {
  const { content, toolCallId, functions } = props;
  const { t } = useTranslationRef(screensTranslationRef);
  const { frameUrl, ask } = useContext(ScreenContext);
  const { palette } = useTheme();
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [live] = useState(props.live ?? content.generating !== false);
  const [run, setRun] = useState<(code: string) => void>();
  const [height, setHeight] = useState<number>();
  const [error, setError] = useState<string>();
  const [large, setLarge] = useState(false);
  const done = useRef({ page: '', functions: false, expressions: 0 });

  useEffect(() => {
    if (!frame.current) return undefined;
    done.current = { page: '', functions: false, expressions: 0 };
    let resizes = 0;
    const user: { line?: ReturnType<typeof listenToFrame> } = {};
    const api: Record<string, (args: any) => unknown> = {
      reportError: (message: string) => {
        const text = String(message).slice(0, 300);
        setError(text);
        if (live) screenResults.fail(toolCallId, text);
      },
      reportSettled: () => {
        if (live) screenResults.settle(toolCallId);
      },
      // A layout that depends on the frame's own height would grow for ever.
      reportHeight: (value: number) => {
        if (++resizes < 200) setHeight(Math.min(Number(value), MAX_HEIGHT));
      },
    };
    // Only for someone who is using this screen: not by itself, and not when they click elsewhere.
    for (const { name, handler } of functions) {
      api[name] = async args => {
        if (!user.line?.recentlyUsed()) {
          return { error: 'Only right after a click in this screen' };
        }
        if (name === 'askAssistant') user.line.spend();
        return handler(args);
      };
    }
    const Sandbox: typeof Websandbox =
      (Websandbox as any).default ?? Websandbox;
    const sandbox = Sandbox.create(api, {
      frameContainer: frame.current,
      frameSrc: frameUrl,
      allowAdditionalAttributes: '',
    });
    user.line = listenToFrame(sandbox.iframe, collapseScreens);
    Object.assign(sandbox.iframe.style, {
      width: '100%',
      height: '100%',
      border: '0',
      display: 'block',
    });
    let alive = true;
    // One after another: each piece of code may need what the one before it made.
    let queue: Promise<unknown> = sandbox.promise.then(() =>
      sandbox.run(`${PREPARE};${KIT}`),
    );
    queue.then(() => {
      if (!alive) return;
      setRun(() => (code: string) => {
        queue = queue
          .then(() => sandbox.run(code))
          .catch(reason => api.reportError(reason?.message ?? reason));
      });
    });
    return () => {
      alive = false;
      setRun(undefined);
      user.line?.stop();
      sandbox.destroy();
    };
  }, [frameUrl, functions, live, toolCallId]);

  useEffect(() => run?.(setTheme(palette)), [run, palette]);
  // Not where the frame is made: another language would load it again.
  useEffect(() => {
    const iframe = frame.current?.querySelector('iframe');
    if (iframe) iframe.title = t('title');
  }, [run, t]);

  const html = content.html?.join('') ?? '';
  const css = content.cssComplete ? content.css ?? '' : '';
  const final = Boolean(content.htmlComplete);
  useEffect(() => {
    if (!run || !html || (!final && !css)) return undefined;
    const show = () => {
      const key = `${final}:${html.length}:${css.length}`;
      if (done.current.page === key) return;
      done.current.page = key;
      run(setPage(html, css, final));
    };
    if (final) {
      show();
      return undefined;
    }
    const timer = setTimeout(show, 300);
    return () => clearTimeout(timer);
  }, [run, html, css, final]);

  const { jsFunctions, jsExpressions, generating } = content;
  const functionsReady =
    content.jsFunctionsComplete ||
    Boolean(jsExpressions?.length) ||
    generating === false;
  useEffect(() => {
    if (!run || !final) return;
    if (jsFunctions && functionsReady && !done.current.functions) {
      done.current.functions = true;
      run(jsFunctions);
    }
    const next = (jsExpressions ?? []).slice(done.current.expressions);
    done.current.expressions += next.length;
    next.forEach(run);
    if (generating === false) {
      // After everything above, and a moment for what it started.
      run(
        `setTimeout(() => Websandbox.connection.remote.reportSettled(), 700)`,
      );
    }
  }, [run, final, jsFunctions, functionsReady, jsExpressions, generating]);

  const enlarge = () => {
    if (large) box.current?.hidePopover();
    else box.current?.showPopover();
  };
  useEffect(() => {
    const element = box.current;
    // The top layer, because moving the frame elsewhere in the page would load it again.
    element?.setAttribute('popover', 'manual');
    const onToggle = (event: Event) =>
      setLarge((event as ToggleEvent).newState === 'open');
    element?.addEventListener('toggle', onToggle);
    const stop = collapseOnEscape();
    return () => {
      element?.removeEventListener('toggle', onToggle);
      stop();
    };
  }, []);

  useEffect(
    () => (large && box.current ? onlyHere(box.current) : undefined),
    [large],
  );

  const busy = generating !== false;
  const shown = height ?? content.initialHeight ?? 200;
  return (
    <div style={{ minHeight: large ? shown : undefined }}>
      <div
        ref={box}
        role="group"
        aria-label={t('title')}
        className="portal-screen"
        style={
          {
            '--screen-paper': palette.background.paper,
            '--screen-border': palette.divider,
            '--screen-accent': palette.primary.main,
          } as CSSProperties
        }
        {...{ [SCREEN]: '' }}
      >
        <div className="portal-screen-bar">
          <span role="status">{busy ? t('making') : ''}</span>
          <button type="button" onClick={enlarge}>
            {t(large ? 'back' : 'enlarge')}
          </button>
        </div>
        <div
          ref={frame}
          className="portal-screen-frame"
          style={large ? undefined : { height: shown }}
        />
        {error && !busy && (
          <div className="portal-screen-bar" role="alert">
            <span title={error}>{t('broken')}</span>
            <button
              type="button"
              onClick={() => {
                collapseScreens();
                ask(t('fix', { error }));
              }}
            >
              {t('askToFix')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
