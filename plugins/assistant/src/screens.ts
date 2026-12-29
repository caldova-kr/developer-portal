/** Marks the box around a generated screen. */
export const SCREEN = 'data-assistant-screen';

/** Puts enlarged screens back into the conversation. */
export function collapseScreens() {
  document.querySelectorAll<HTMLElement>(`[${SCREEN}]`).forEach(screen => {
    if (screen.matches(':popover-open')) screen.hidePopover();
  });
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
    recentlyUsed: () => now() - used < RECENT,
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
