/** Where a site made by our templates has its picture. Its address may name a folder, with a slash or not, or a page. */
export function previewOf(site: string): string {
  const url = new URL(site);
  url.search = '';
  url.hash = '';
  if (!/(\/|\.html?)$/i.test(url.pathname)) url.pathname += '/';
  return new URL('assets/social-preview.png', url).href;
}
