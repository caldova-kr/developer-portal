import { KIT } from './kit';

describe('the helpers of generated screens', () => {
  let resized: () => void;
  let width: number;
  const w = window as any;
  beforeEach(() => {
    width = 400;
    w.ResizeObserver = class {
      constructor(callback: () => void) {
        resized = callback;
      }
      observe() {}
    };
    w.d3 = { select: (node: Element) => node };
    document.body.innerHTML =
      '<div id="chart" style="height: 90px; padding: 0 10px"></div><button>a</button>';
    document.querySelector('#chart')!.getBoundingClientRect = () =>
      ({ width } as DOMRect);
    // eslint-disable-next-line no-new-func
    new Function(KIT)();
  });

  it('draws at the real width, and again only when that changes', () => {
    const draw = jest.fn();
    const redraw = w.fit('#chart', (at: number) => at / 2, draw);
    expect(draw.mock.calls[0].slice(1)).toEqual([380, 190]);
    resized();
    expect(draw).toHaveBeenCalledTimes(1);
    width = 1000;
    resized();
    expect(draw.mock.calls[1].slice(1)).toEqual([980, 490]);
    redraw();
    expect(draw).toHaveBeenCalledTimes(3);
    expect(document.querySelectorAll('#chart svg')).toHaveLength(1);
    // A height in the styles would cut the drawing off.
    expect(document.querySelector<HTMLElement>('#chart')!.style.height).toBe(
      'auto',
    );
    expect(() => w.fit('#nothing', 1, draw)).toThrow('#nothing');
  });

  it('takes the place of an svg it is given', () => {
    document.body.innerHTML = '<svg id="map" class="big"></svg>';
    w.fit('#map', 300, () => {});
    expect(document.querySelector('svg svg')).toBeNull();
    const map = document.querySelector('#map')!;
    expect(map.tagName).toBe('DIV');
    expect(map).toHaveClass('big');
  });

  it('shows names as text, by mouse and by keyboard', () => {
    const button = document.querySelector('button')!;
    w.tip(button, '<b>a</b>');
    button.focus();
    expect(document.body.lastElementChild).toHaveTextContent('<b>a</b>');
    expect(document.body.lastElementChild).toBeVisible();
    button.blur();
    expect(document.body.lastElementChild).not.toBeVisible();
    expect(button).toHaveAccessibleName('<b>a</b>');
  });

  it('tells the code of a form that it was sent, which the sandbox would not', () => {
    document.body.innerHTML =
      '<form><input required /><button>Send</button></form>';
    const sent = jest.fn();
    document.querySelector('form')!.addEventListener('submit', sent);
    // False: nothing is left to the browser, which would refuse.
    const click = () =>
      document
        .querySelector('button')!
        .dispatchEvent(
          new MouseEvent('click', { bubbles: true, cancelable: true }),
        );
    expect(click()).toBe(false);
    expect(sent).not.toHaveBeenCalled();
    document.querySelector('input')!.value = 'a';
    expect(click()).toBe(false);
    expect(sent).toHaveBeenCalledTimes(1);
  });

  it('sends a form without a button on Enter, as browsers do', () => {
    const sent = jest.fn();
    const enter = (fields: string, init = {}) => {
      document.body.innerHTML = `<form>${fields}</form>`;
      document.querySelector('form')!.addEventListener('submit', sent);
      document.querySelector('input')!.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Enter',
          bubbles: true,
          cancelable: true,
          ...init,
        }),
      );
      return sent.mock.calls.length;
    };
    expect(enter('<input required />')).toBe(0);
    expect(enter('<input /><input />')).toBe(0);
    // Enter that only finishes a Korean letter.
    expect(enter('<input />', { isComposing: true })).toBe(0);
    // The browser clicks the button itself.
    expect(enter('<input /><button>Send</button>')).toBe(0);
    expect(enter('<input /><input type="checkbox" />')).toBe(1);
  });

  it('lets Tab reach what has a tooltip, but not hundreds of them', () => {
    const marks = (count: number) => {
      document.body.innerHTML = `<svg>${'<circle />'.repeat(count)}</svg>`;
      const nodes = [...document.querySelectorAll('circle')];
      w.tip({ nodes: () => nodes }, 'a');
      return nodes.filter(node => node.getAttribute('tabindex') === '0').length;
    };
    expect(marks(3)).toBe(3);
    expect(marks(365)).toBe(0);
  });
});
