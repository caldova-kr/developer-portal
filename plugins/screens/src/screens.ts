/** Marks the box around a generated screen. */
export const SCREEN = 'data-assistant-screen';

/** Puts enlarged screens back into the conversation, and says whether there were any. */
export function collapseScreens(): boolean {
  const large = [
    ...document.querySelectorAll<HTMLElement>(`[${SCREEN}]`),
  ].filter(screen => screen.matches(':popover-open'));
  large.forEach(screen => screen.hidePopover());
  return large.length > 0;
}

/** Listens before anyone else, for the panel around a screen closes on Escape too. One press closes one thing. */
export function collapseOnEscape(): () => void {
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && collapseScreens()) {
      event.stopImmediatePropagation();
    }
  };
  window.addEventListener('keydown', onKey, true);
  return () => window.removeEventListener('keydown', onKey, true);
}

/** While something covers everything else, the keyboard and screen readers should not get to what is under it. */
export function onlyHere(element: Element): () => void {
  const covered: Element[] = [];
  for (let at = element; at.parentElement; at = at.parentElement) {
    if (at === document.body) break;
    for (const other of at.parentElement.children) {
      if (other === at || other.hasAttribute('inert')) continue;
      other.setAttribute('inert', '');
      covered.push(other);
    }
  }
  return () => covered.forEach(other => other.removeAttribute('inert'));
}

const LINE = 'portal-screen-line';
/** As long as the browser itself lets a click count. */
const RECENT = 5000;

/**
 * Whether the user has just used this frame, and not another or the portal. The frame's own first script says so
 * (assistant-backend's frame.ts), over a port it sends before anything generated runs. Only the first one counts.
 */
export function listenToFrame(
  frame: HTMLIFrameElement,
  onEscape: () => void,
  now: () => number = Date.now,
) {
  let port: MessagePort | undefined;
  let used = -Infinity;
  const onMessage = ({ source, data, ports }: MessageEvent) => {
    if (port || data !== LINE || source !== frame.contentWindow) return;
    port = ports[0];
    port.onmessage = ({ data: what }) => {
      if (what === 'escape') onEscape();
      else used = now();
    };
  };
  window.addEventListener('message', onMessage);
  return {
    /** And still in it: once the user is elsewhere, what this screen does is no longer their doing. */
    recentlyUsed: () =>
      now() - used < RECENT && document.activeElement === frame,
    /** For what should happen once for a click. */
    spend: () => {
      used = -Infinity;
    },
    stop: () => {
      window.removeEventListener('message', onMessage);
      port?.close();
    },
  };
}
