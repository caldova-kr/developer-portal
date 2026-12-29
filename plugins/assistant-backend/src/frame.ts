import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Router } from 'express';

/** Libraries generated screens may use, served by us: the frame cannot load anything from elsewhere. */
const LIBRARIES: Record<string, () => string> = {
  'd3.js': () => join(dirname(require.resolve('d3')), 'd3.min.js'),
  'chart.js': () =>
    join(dirname(require.resolve('chart.js')), 'chart.umd.min.js'),
  'frame.js': () => require.resolve('@jetbrains/websandbox/dist/frame.js'),
};

/**
 * The page generated screens run in. It is a document of its own with a policy of its own, so the portal's policy does
 * not have to allow inline scripts. `sandbox` without allow-same-origin gives it no origin: no cookies, no storage,
 * no reaching into the portal. With no connections either, what it is shown cannot be sent anywhere.
 */
export function framePolicy(baseUrl: string, appOrigin: string): string {
  return [
    'sandbox allow-scripts',
    "default-src 'none'",
    `script-src 'unsafe-inline' ${baseUrl}/lib/`,
    "style-src 'unsafe-inline'",
    'img-src data: https://avatars.githubusercontent.com https://repository-images.githubusercontent.com',
    "connect-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
    `frame-ancestors ${appOrigin}`,
  ].join('; ');
}

/**
 * connect-src says nothing about WebRTC, and browsers do not know the webrtc directive. So its constructors go before
 * anything generated runs, and so does each way to a fresh window that would still have them.
 */
export const CLOSE = `(() => {
  const gone = (target, name) => Object.defineProperty(target, name, { value: undefined, writable: false, configurable: false });
  for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection', 'mozRTCPeerConnection', 'RTCDataChannel', 'RTCIceTransport', 'WebTransport']) gone(window, name);
  for (const name of ['attachShadow', 'setHTMLUnsafe', 'setHTML']) gone(Element.prototype, name);
  gone(Document, 'parseHTMLUnsafe');
  // Kept from here on, in case generated code replaces them.
  const { apply } = Reflect;
  const { matches, querySelectorAll, remove } = Element.prototype;
  const getter = (type, name) => Object.getOwnPropertyDescriptor(type.prototype, name).get;
  const addedNodes = getter(MutationRecord, 'addedNodes');
  const lengthOf = getter(NodeList, 'length');
  const isElement = node => node instanceof Element;
  const windows = 'iframe,frame,object,embed,fencedframe,portal,link,meta,base';
  new MutationObserver(changes => {
    for (let i = 0; i < changes.length; i++) {
      const nodes = apply(addedNodes, changes[i], []);
      for (let n = 0; n < apply(lengthOf, nodes, []); n++) {
        const node = nodes[n];
        if (!isElement(node)) continue;
        if (apply(matches, node, [windows])) { apply(remove, node, []); continue; }
        const found = apply(querySelectorAll, node, [windows]);
        for (let f = 0; f < apply(lengthOf, found, []); f++) apply(remove, found[f], []);
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
})()`;

export function createFrameRouter(options: {
  baseUrl: string;
  appOrigin: string;
}): Router {
  const { baseUrl, appOrigin } = options;
  const files = new Map(
    Object.entries(LIBRARIES).map(([name, find]) => [
      name,
      readFileSync(find(), 'utf8'),
    ]),
  );
  const script = (name: string) =>
    `<script src="${baseUrl}/lib/${name}"></script>`;
  const page = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8">
<style>:root{color-scheme:light dark}body{margin:0;padding:4px;font:14px/1.5 -apple-system,'Apple SD Gothic Neo','Malgun Gothic',system-ui,sans-serif}*{box-sizing:border-box}button,input,select,textarea{font:inherit;color:inherit}</style>
<script>${CLOSE}</script>${script('d3.js')}${script(
    'chart.js',
  )}</head><body></body>${script('frame.js')}</html>`;

  const router = Router();
  router.get('/frame', (_req, res) => {
    res
      .set('content-security-policy', framePolicy(baseUrl, appOrigin))
      .removeHeader('x-frame-options'); // says only yes or no; frame-ancestors says who
    res.set('cache-control', 'no-cache').type('html').send(page);
  });
  router.get('/lib/:name', (req, res) => {
    const file = files.get(req.params.name);
    if (!file) {
      res.status(404).end();
      return;
    }
    res.set('cache-control', 'public, max-age=3600').type('js').send(file);
  });
  return router;
}
