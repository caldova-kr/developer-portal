const PROXY = 'https://camo.githubusercontent.com/';

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/**
 * Where GitHub's proxy has these pictures, which is how READMEs there show them too.
 *
 * The portal could let pictures from everywhere through instead. But the assistant reads READMEs of others, and one of
 * them could talk it into showing a picture whose address takes what it knows along. An address of the proxy is signed
 * by GitHub, so nobody can make one up. `token` may be empty: GitHub answers a few times an hour without one.
 */
export async function throughGithub(
  urls: string[],
  token: string,
): Promise<Map<string, string>> {
  const reply = await fetch('https://api.github.com/markdown', {
    method: 'POST',
    headers: {
      accept: 'application/vnd.github+json',
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify({
      // Numbered: GitHub may write an address in another way, or leave one out
      text: urls
        .map((url, i) => `<img alt="${i}" src="${escape(url)}">`)
        .join('\n\n'),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!reply.ok) throw new Error(`GitHub answered ${reply.status}`);
  const page = new DOMParser().parseFromString(await reply.text(), 'text/html');
  return new Map(
    [...page.querySelectorAll('img')].flatMap(img => {
      const url = urls[Number(img.alt)];
      const src = img.getAttribute('src') ?? '';
      return url && src.startsWith(PROXY) ? [[url, src] as const] : [];
    }),
  );
}
