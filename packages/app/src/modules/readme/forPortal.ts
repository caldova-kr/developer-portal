import { fromMarkdown } from 'mdast-util-from-markdown';
import { visit } from 'unist-util-visit';

export type Callout = 'note' | 'tip' | 'important' | 'warning' | 'caution';

const CALLOUT = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?=[^\S\n]*(\n|$))/i;

/** The branch may have slashes in its name. */
const SOURCE = /^url:https:\/\/github\.com\/([^/]+\/[^/]+)\/tree\/(.+?)\/*$/;
const ELSEWHERE = /^([a-z][a-z0-9+.-]*:|\/\/|#)/i;
/** Where a link or picture goes: after its text, or after the name of a definition. */
const INLINE =
  /\]\(\s*(<[^<>\n]*>|[^\s]+?)(\s+("[^]*"|'[^]*'|\([^]*\)))?\s*\)$/;
const DEFINED = /\]:\s*(<[^<>\n]*>|\S+)/;

/**
 * A README as it reads on GitHub. Its pictures and links are relative to the repository, and would be looked for in the
 * portal. `source` is the entity's source location; for another host than GitHub the text stays as it is.
 *
 * Only the addresses are replaced, where the parser found them, so that code and everything else keep every letter.
 */
export function forPortal(
  markdown: string,
  source: string | undefined,
  nameOf: (callout: Callout) => string,
): string {
  const [, repo, branch] = SOURCE.exec(source ?? '') ?? [];
  if (!repo) return markdown;
  const picture = `https://raw.githubusercontent.com/${repo}/${branch}/`;
  const page = `https://github.com/${repo}/blob/${branch}/`;

  const edits: Array<{ start: number; end: number; text: string }> = [];
  const move = (
    node: { url: string; position?: any },
    base: string,
    place: RegExp,
    from = node.position.start.offset,
  ) => {
    if (!node.url || ELSEWHERE.test(node.url)) return;
    const found = place.exec(markdown.slice(from, node.position.end.offset));
    if (!found) return;
    const start = from + found.index + found[0].indexOf(found[1]);
    const { href } = new URL(node.url.replace(/^\/+/, ''), base);
    edits.push({
      start,
      end: start + found[1].length,
      text: href.replace(/\(/g, '%28').replace(/\)/g, '%29'),
    });
  };

  const tree = fromMarkdown(markdown);
  const pictures = new Set<string>();
  visit(tree, 'imageReference', node => {
    pictures.add(node.identifier);
  });
  visit(tree, node => {
    if (node.type === 'image') move(node, picture, INLINE);
    if (node.type === 'link') {
      // After what it contains, which may be a picture with an address of its own
      move(node, page, INLINE, node.children.at(-1)?.position?.end.offset);
    }
    if (node.type === 'definition') {
      move(node, pictures.has(node.identifier) ? picture : page, DEFINED);
    }
    if (node.type === 'blockquote') {
      const [first] = node.children;
      const text = first?.type === 'paragraph' ? first.children[0] : undefined;
      const callout = text?.type === 'text' && CALLOUT.exec(text.value);
      if (callout) {
        const start = text.position!.start.offset!;
        const end = start + callout[0].length;
        // Would stand between the backslash and the end of the line
        const [space] = /^[^\S\r\n]*/.exec(markdown.slice(end))!;
        edits.push({
          start,
          end: end + (callout[2] ? space.length : 0),
          // The backslash is a line break, if a line follows
          text: `**${nameOf(callout[1].toLowerCase() as Callout)}**${
            callout[2] ? '\\' : ''
          }`,
        });
      }
    }
  });
  return edits
    .sort((a, b) => b.start - a.start)
    .reduce(
      (text, edit) =>
        text.slice(0, edit.start) + edit.text + text.slice(edit.end),
      markdown,
    );
}
