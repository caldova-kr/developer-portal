/**
 * What generated code finds in the frame. Two helpers for what models get wrong when they write it anew each time:
 * drawings that swell with the screen, text and all, and tooltips that are cut off or only work with a mouse. And forms
 * that work: the sandbox lets none be sent, and browsers then do not even tell the code that someone tried.
 */
export const KIT = `(() => {
  const find = target => typeof target === 'string' ? document.querySelector(target) : target;
  // Draws at the size there really is, and again when that changes, so text keeps its size. Returns a way to redraw.
  window.fit = (target, height, draw) => {
    let box = find(target);
    if (!box) throw new Error('fit: nothing matches ' + target);
    // Models often give it an svg, and one inside another keeps to 150px.
    if (box.tagName.toLowerCase() === 'svg') {
      const div = document.createElement('div');
      for (const name of ['id', 'class', 'role', 'aria-label']) if (box.hasAttribute(name)) div.setAttribute(name, box.getAttribute(name));
      box.replaceWith(div);
      box = div;
    }
    // Whatever height the styles give the box, the drawing would be cut off at it. And it may not hold the box open.
    for (const [name, value] of [['height', 'auto'], ['max-height', 'none'], ['min-width', '0']]) box.style.setProperty(name, value, 'important');
    let drawn = 0;
    const go = () => {
      const style = getComputedStyle(box);
      const edges = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((sum, edge) => sum + (parseFloat(style[edge]) || 0), 0);
      const width = Math.floor(box.getBoundingClientRect().width - edges);
      if (width <= 0 || Math.abs(width - drawn) < 2) return;
      drawn = width;
      const h = typeof height === 'function' ? height(width) : height;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      for (const [name, value] of Object.entries({ width, height: h, viewBox: '0 0 ' + width + ' ' + h })) svg.setAttribute(name, value);
      svg.style.cssText = 'display:block;max-width:100%';
      box.replaceChildren(svg);
      draw(window.d3.select(svg), width, h);
    };
    go();
    new ResizeObserver(go).observe(box);
    return () => { drawn = 0; go(); };
  };
  let bubble;
  const hide = () => { if (bubble) bubble.style.display = 'none'; };
  const show = (text, x, y) => {
    if (!bubble) {
      bubble = document.createElement('div');
      bubble.style.cssText = 'position:fixed;z-index:99;max-width:260px;padding:6px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);font-size:12px;line-height:1.5;white-space:pre-line;pointer-events:none;box-shadow:0 4px 16px rgb(0 0 0 / 25%)';
      document.body.append(bubble);
    }
    bubble.textContent = text;
    bubble.style.display = 'block';
    const { width, height } = bubble.getBoundingClientRect();
    bubble.style.left = Math.max(4, Math.min(x + 12, innerWidth - width - 4)) + 'px';
    bubble.style.top = (y - height - 12 > 4 ? y - height - 12 : Math.max(4, Math.min(y + 16, innerHeight - height - 4))) + 'px';
  };
  // A tooltip for each element of a d3 selection, or one element. text gets the datum.
  window.tip = (target, text) => {
    const nodes = target && target.nodes ? target.nodes() : [find(target)];
    for (const node of nodes) {
      // By Tab as well, unless that would mean hundreds of stops: a calendar's days, say.
      if (nodes.length <= 40 && node.tabIndex < 0 && !node.hasAttribute('tabindex')) node.setAttribute('tabindex', '0');
      const say = () => String(typeof text === 'function' ? text(node.__data__) : text);
      node.setAttribute('aria-label', say());
      node.addEventListener('pointermove', event => show(say(), event.clientX, event.clientY));
      node.addEventListener('pointerleave', hide);
      node.addEventListener('focus', () => { const at = node.getBoundingClientRect(); show(say(), at.left + at.width / 2, at.top); });
      node.addEventListener('blur', hide);
    }
    return target;
  };
  HTMLFormElement.prototype.requestSubmit = function (submitter = null) {
    if (!this.noValidate && !(submitter && submitter.formNoValidate) && !this.reportValidity()) return;
    this.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true, submitter }));
  };
  // Enter in a field arrives here too, as a click on the form's button.
  document.addEventListener('click', event => {
    const button = event.target.closest && event.target.closest('button, input');
    if (event.defaultPrevented || !button || !button.form || !['submit', 'image'].includes(button.type)) return;
    event.preventDefault();
    button.form.requestSubmit(button);
  });
  // Without a button there is no click. Browsers then send a form on Enter if it has one field to type in.
  const typed = ['text', 'search', 'tel', 'url', 'email', 'password', 'number', 'date', 'month', 'week', 'time', 'datetime-local'];
  document.addEventListener('keydown', event => {
    const field = event.target;
    if (event.key !== 'Enter' || event.isComposing || event.defaultPrevented || field.tagName !== 'INPUT' || !field.form) return;
    if (!typed.includes(field.type) && !['checkbox', 'radio'].includes(field.type)) return;
    const parts = [...field.form.elements, ...field.form.querySelectorAll('input[type=image]')];
    if (parts.some(part => ['submit', 'image'].includes(part.type))) return;
    if (parts.filter(part => part.tagName === 'INPUT' && typed.includes(part.type)).length > 1) return;
    event.preventDefault();
    field.form.requestSubmit();
  });
})()`;
