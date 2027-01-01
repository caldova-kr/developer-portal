import type { ScreenContent } from './GeneratedScreen';

/** What the model gives the tool. While it writes, all of it may be missing or half there. */
export interface ScreenArgs {
  initialHeight?: number;
  css?: string;
  html?: string;
  jsFunctions?: string;
  jsExpressions?: string[];
}

/** Stopped is when the user ended the turn: what is there stays as it was, and may end anywhere. */
export type Progress = 'writing' | 'complete' | 'stopped';

/**
 * The page can be shown while it is written. Code only runs once the call is complete: the parts come in whatever order
 * the model chose, and half a function is an error.
 */
export function contentFrom(
  args: ScreenArgs,
  progress: Progress,
): ScreenContent {
  const { initialHeight, css, html, jsFunctions, jsExpressions } = args;
  const complete = progress === 'complete';
  return {
    initialHeight,
    generating: progress === 'writing',
    css,
    cssComplete: complete || html !== undefined,
    html: html === undefined ? undefined : [html],
    htmlComplete: complete,
    ...(complete && { jsFunctions, jsFunctionsComplete: true, jsExpressions }),
  };
}
