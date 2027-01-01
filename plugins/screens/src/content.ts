import type { ScreenContent } from './GeneratedScreen';

/** What the model gives the tool, in this order. While it writes, all of it may be missing or half there. */
export interface ScreenArgs {
  initialHeight?: number;
  css?: string;
  html?: string;
  jsFunctions?: string;
  jsExpressions?: string[];
}

/** While the model writes, a part is complete once the next one has begun. */
export function contentFrom(args: ScreenArgs, writing: boolean): ScreenContent {
  const { initialHeight, css, html, jsFunctions, jsExpressions } = args;
  const begun = (...parts: unknown[]) =>
    !writing || parts.some(part => part !== undefined);
  return {
    initialHeight,
    generating: writing,
    css,
    cssComplete: begun(html, jsFunctions, jsExpressions),
    html: html === undefined ? undefined : [html],
    htmlComplete: begun(jsFunctions, jsExpressions),
    jsFunctions,
    jsFunctionsComplete: begun(jsExpressions),
    // Each runs as soon as it is here, and the last may be half an expression.
    jsExpressions: writing ? jsExpressions?.slice(0, -1) : jsExpressions,
  };
}
