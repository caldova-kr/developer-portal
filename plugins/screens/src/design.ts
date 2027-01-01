import type { Theme } from '@material-ui/core/styles';

/** For the model: the tool that generates screens. */
export const SCREEN_TOOL = `Show the user a screen you write yourself: a chart, map of relations, timeline, explorer, simulator, game, form or anything else that fits. It runs in a sandboxed frame and stays in the conversation. The result says whether your code ran; if it did not, correct it and call this again.

Write the parameters in exactly this order:
1. initialHeight
2. css: all styles
3. html: the content of the body, without <script>, <style> or <link>. Put lang="ko" or lang="en" on the first element, the language of the conversation
4. jsFunctions: function and const declarations only, no calls. Check every template literal, quote and bracket.
5. jsExpressions: calls that start things, one per item, e.g. "drawChart()"
Both run once the page is ready: do not wait for load events, and attach handlers in the first expression only.

Write data as plain JSON constants. Build elements with document.createElement or d3 and set text with textContent: names can have quotes or <.`;

/** How generated screens look and what they can use. Goes to the model with the tool that generates them. */
export const DESIGN = `The screen is about 330px wide in the panel and up to 1400px when enlarged. It has to be good at both: one column when narrow, and use the room when wide (CSS grid with auto-fit, or a @media (min-width: 700px)). Never a fixed width or 100vh.

## What is there
- Global d3 (v7) and Chart (Chart.js v4). Nothing else can be loaded: no CDN, no fonts, no fetch, no other images than data: and GitHub avatars. Draw icons as inline SVG.
- fit(selector of a <div>, height, (svg, width, height) => {...}) draws with d3 at the real size, and again when it changes, so text stays 11-13px. Use it for every SVG, with a height like w => w > 700 ? 540 : 320. It returns a function that redraws, for filters and modes. Keep margins wide enough for the labels.
- tip(d3selection, d => "text") gives marks a tooltip. \\n starts a line.
- For Chart.js put each canvas in a div with a fixed height and maintainAspectRatio:false.
- Calls into the portal: await Websandbox.connection.remote.<name>(args), only in handlers of clicks and keys. askAssistant({ text }) continues the conversation as the user: "tell me more", choosing, submitting a form (every value in the text). openPage({ path }) shows a page of the portal. queryCatalog({ filter: { kind: 'component' }, text, fields, limit }) returns { items, totalItems }. fillTemplateForm({ templateRef: 'template:default/x', values: {} }) opens a template's form. Each returns { error } when it did not work: show that.

## Drawing
- Real values from tools only, never samples. Say when data is missing.
- Force graph: forceCollide wide enough for labels, clamp nodes inside the edges, 200 ticks before the first paint, drag to move, hover to light up neighbours. Names over 18 characters are cut, whole in the tooltip.
- One node per entity, joined by entity ref. Leave out Location entities, generated names and ids.

## Look
- CSS variables that are set: --bg --surface --text --muted --border --accent --accent-2 --good --warn --bad, and --c1 to --c8 for series. Use them in SVG too (fill: var(--c1)).
- Transparent page background, 1px borders, 10px radius, 13-14px text, tabular numbers, generous space. One element is clearly the largest. No rows of equal cards and no lists of links.
- The heading says what was found, not what the chart is. Units and period underneath.
- Everything reacts: hover, selection that fills a detail area, filters or modes that redraw with a transition. Everything clickable is a <button> or <a>, usable by keyboard.`;

/** The portal's own colours, so that a generated screen looks like a part of it. */
export function themeVariables(palette: Theme['palette']): string {
  const dark = palette.type === 'dark';
  const colors = {
    bg: palette.background.paper,
    surface: palette.background.default,
    text: palette.text.primary,
    muted: palette.text.secondary,
    border: palette.divider,
    accent: palette.primary.main,
    'accent-2': dark ? '#8ab8ff' : '#1759c8',
    good: dark ? '#4fd08b' : '#14804a',
    warn: dark ? '#f2b84b' : '#a15c00',
    bad: dark ? '#ff7b7b' : '#c0352b',
  };
  const series = dark
    ? [
        '#6aa8ff',
        '#48e6c0',
        '#f2b84b',
        '#c39bff',
        '#ff8fa3',
        '#7bd3ea',
        '#b5d96b',
        '#ffa86a',
      ]
    : [
        '#1759c0',
        '#087568',
        '#b26a00',
        '#7a4bc2',
        '#c2385b',
        '#1c7f9c',
        '#5c7f16',
        '#c4560f',
      ];
  return [
    ...Object.entries(colors).map(([name, value]) => `--${name}:${value}`),
    ...series.map((value, i) => `--c${i + 1}:${value}`),
    `color-scheme:${dark ? 'dark' : 'light'}`,
  ].join(';');
}
