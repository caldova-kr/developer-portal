/** Marks the box around a generated screen. */
export const SCREEN = 'data-assistant-screen';

/** Puts enlarged screens back into the conversation. */
export function collapseScreens() {
  document.querySelectorAll<HTMLElement>(`[${SCREEN}]`).forEach(screen => {
    if (screen.matches(':popover-open')) screen.hidePopover();
  });
}

/**
 * Whether the user has just clicked or typed in a generated screen. The browser only says that they did so somewhere on
 * the page; that the focus is in a screen tells where. A script cannot bring about either by itself.
 */
export function usedScreen(): boolean {
  const { activeElement } = document;
  return (
    navigator.userActivation?.isActive === true &&
    activeElement?.tagName === 'IFRAME' &&
    activeElement.closest(`[${SCREEN}]`) !== null
  );
}
