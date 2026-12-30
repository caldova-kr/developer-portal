import type { Theme } from '@material-ui/core/styles';

/** For the model: the tool that generates screens. CopilotKit's own text offers libraries from CDNs, which are blocked. */
export const SCREEN_TOOL = `Show the user a screen you write yourself: a dashboard, chart, graph, comparison, timeline, form or anything else that fits. It runs in a sandboxed frame and stays in the conversation. The result says whether your code ran; if it did not, correct it and call this again.

Write the parameters in exactly this order:
1. initialHeight and placeholderMessages (one or two short lines, shown meanwhile, in the language of the conversation)
2. css: all styles
3. html: the content of the body, without <script>, <style> or <link>. Put lang="ko" or lang="en" on the first element, the language of the conversation
4. jsFunctions: function and const declarations only, no calls. Valid JavaScript: check every template literal, quote and bracket.
5. jsExpressions: calls that start things, one per item, e.g. "drawChart()"
Both run once the page is ready: do not wait for load events, and attach handlers in the first expression only. Every control does something the user can see.

Write data as plain JSON constants. Build elements with document.createElement or d3 and set text with textContent, so that names with quotes or < cannot break the page.`;

/** How generated screens look and what they can use. Goes to the model with the tool that generates them. */
export const DESIGN = `The screen appears inside the portal's assistant panel, about 400px wide and up to 1100px when enlarged. Lay it out so that it works at both; never set a fixed width or use 100vh.

## What is there
- Global d3 (v7) and Chart (Chart.js v4). Nothing else can be loaded: no CDN, no fonts, no fetch, no other images than data: and GitHub avatars and previews. Draw icons and diagrams as inline SVG.
- Put behaviour in jsFunctions and jsExpressions, not in <script> tags. Data you already have goes into the code as a constant; use real values from tools only, never samples.
- Calls into the portal: await Websandbox.connection.remote.<name>(args). All of them only work right after the user clicked or typed in the screen, so call them in event handlers and put what the screen starts with into the code. askAssistant({ text }) continues the conversation as the user; use it for "tell me more", for choosing among options and for submitting a form (put every value in the text). openPage({ path }) shows a page of the portal. queryCatalog(...) reads the catalog live. fillTemplateForm(...) opens a template's form. Each returns { error } when it did not work: show that.

## Choosing a form
Pick what fits the question, and do not repeat the same layout: force graph or arc diagram for relations, treemap or packed circles for size, calendar heatmap or timeline for time, small multiples for comparison, stepper for progress, a real form with fitting controls for input. Combine a few when an overview is asked for, with one clear focal point.

## Drawing
- The width changes when the user enlarges the screen. Give every SVG a viewBox and width:100%, height:auto, and compute positions from the viewBox, never from clientWidth. For Chart.js put each canvas in a div with a fixed height and maintainAspectRatio:false.
- Force graph: centre at the middle of the viewBox, forceCollide wide enough for labels, clamp every node inside the edges on each tick, run about 200 ticks before the first paint. Labels of at most 18 characters with the full name in a tooltip.
- One node per entity: join relations by entity ref (kind:namespace/name), show the title.
- Leave out what tells the user nothing: Location entities, generated names, ids.

## Look
- Use the CSS variables that are set: --bg --surface --text --muted --border --accent --accent-2 --good --warn --bad, and --c1 to --c8 for series. They follow the light or dark theme. In JavaScript read them with getComputedStyle(document.documentElement).
- Transparent page background. Surfaces with a 1px border and 10px radius. 13-14px text, tabular numbers, labels in the language of the conversation. Short transitions; animate the first drawing once.
- Interactive by default: tooltips, hover emphasis, filters that change the drawing. Everything clickable is a <button> or <a>, usable by keyboard, with a visible focus.
- Say what a chart shows in its heading, and show units. For missing data say that there is none, do not guess.`;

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
