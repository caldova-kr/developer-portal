import { collapseOnEscape, SCREEN } from './screens';

it('closes an enlarged screen on Escape, and nothing around it', () => {
  document.body.innerHTML = `<div ${SCREEN}></div>`;
  const screen = document.querySelector<HTMLElement>(`[${SCREEN}]`)!;
  let large = true;
  screen.matches = () => large; // jsdom has no popovers
  screen.hidePopover = () => {
    large = false;
  };
  const panel = jest.fn();
  window.addEventListener('keydown', panel);
  const stop = collapseOnEscape();
  const press = () =>
    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
  press();
  expect(large).toBe(false);
  expect(panel).not.toHaveBeenCalled();
  press();
  expect(panel).toHaveBeenCalledTimes(1);
  stop();
  window.removeEventListener('keydown', panel);
});
