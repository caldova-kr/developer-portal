const CALLOUTS: Record<string, string> = {
  NOTE: '참고',
  TIP: '도움말',
  IMPORTANT: '중요',
  WARNING: '경고',
  CAUTION: '주의',
};

const SOURCE = /^url:https:\/\/github\.com\/([^/]+\/[^/]+)\/tree\/([^/]+)\/?$/;
const ELSEWHERE = /^([a-z][a-z0-9+.-]*:|\/\/|#)/i;

/**
 * A README as it reads on GitHub. Its pictures and links are relative to the repository, and would be looked for in the
 * portal. `source` is the entity's source location; for another host than GitHub the text stays as it is.
 */
export function forPortal(markdown: string, source = ''): string {
  const [, repo, branch] = SOURCE.exec(source) ?? [];
  if (!repo) return markdown;
  const from = (base: string) => (whole: string, open: string, to: string) =>
    ELSEWHERE.test(to)
      ? whole
      : `${open}${new URL(to.replace(/^\/+/, ''), base).href}`;
  const picture = from(`https://raw.githubusercontent.com/${repo}/${branch}/`);
  const page = from(`https://github.com/${repo}/blob/${branch}/`);
  return markdown
    .split(/(^ {0,3}(?:```|~~~)[\s\S]*?^ {0,3}(?:```|~~~)[^\S\n]*$)/m)
    .map((part, i) =>
      i % 2 // code
        ? part
        : part
            .replace(/(!\[[^\]]*\]\()([^)\s]+)/g, picture)
            .replace(/(\]\()([^)\s]+)/g, page)
            .replace(
              /^(\s*>\s*)\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][^\S\n]*$/gm,
              (_, quote, kind) => `${quote}**${CALLOUTS[kind]}**\n>`,
            ),
    )
    .join('');
}
