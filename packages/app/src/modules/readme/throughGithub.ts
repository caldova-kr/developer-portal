const PROXY = 'https://camo.githubusercontent.com/';

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/**
 * Where GitHub's proxy has these pictures, which is how READMEs there show them too.
 *
 * The portal could let pictures from everywhere through instead. But then whatever gets into one of its pages could send
 * data along in the address of a picture. GitHub signs the proxy's addresses, so none can be made up on the spot. One
 * can have them made beforehand, though, and let the assistant choose: that is why its answers show no pictures at all
 * (.yarn/patches, and plugins/assistant/src/Chat.tsx). `token` may be empty: GitHub answers a few times an hour without.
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
      if (!url || !src.startsWith(PROXY)) return [];
      // For the browser, and which theme a picture is for (readme.css). The proxy does not keep it.
      const [fragment = ''] = /#.*$/.exec(url) ?? [];
      return [[url, src + fragment] as const];
    }),
  );
}
