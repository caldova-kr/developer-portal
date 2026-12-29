/** Marks the box around a generated screen. */
export const SCREEN = 'data-assistant-screen';

/** Puts enlarged screens back into the conversation. */
export function collapseScreens() {
  document.querySelectorAll<HTMLElement>(`[${SCREEN}]`).forEach(screen => {
    if (screen.matches(':popover-open')) screen.hidePopover();
  });
}
