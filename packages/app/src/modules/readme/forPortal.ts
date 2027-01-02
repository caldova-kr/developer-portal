import { fromMarkdown } from 'mdast-util-from-markdown';
import { type DefaultTreeAdapterTypes, parseFragment } from 'parse5';
import { visit } from 'unist-util-visit';

export type Callout = 'note' | 'tip' | 'important' | 'warning' | 'caution';

const CALLOUT = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?=[^\S\n]*(\n|$))/i;

/** The branch may have slashes in its name. */
const SOURCE = /^url:https:\/\/github\.com\/([^/]+\/[^/]+)\/tree\/(.+?)\/*$/;
const BLOB = /^(https:\/\/github\.com\/[^/]+\/[^/]+)\/blob\//i;
const ELSEWHERE = /^([a-z][a-z0-9+.-]*:|\/\/|#)/i;
/** Where a link or picture goes: after its text, or after the name of a definition. */
const INLINE =
  /\]\(\s*(<[^<>\n]*>|[^\s]+?)(\s+("[^]*"|'[^]*'|\([^]*\)))?\s*\)$/;
const DEFINED = /\]:\s*(<[^<>\n]*>|\S+)/;
/** What a picture ends with that has its address in a definition: ][label], ][] or ] */
const LABEL = /\](\[(\\[^]|[^\]\\])*\])?$/;
interface Edit {
  start: number;
  end: number;
  text: string;
}

const apply = (markdown: string, edits: Edit[]) =>
  edits
    .sort((a, b) => b.start - a.start)
    .reduce(
      (text, edit) =>
        text.slice(0, edit.start) + edit.text + text.slice(edit.end),
      markdown,
    );

type Change = (url: string, isPicture: boolean) => string | undefined;

/** In HTML, which READMEs have much of: that is how a picture gets a size. */
function changeHtml(html: string, offset: number, change: Change): Edit[] {
  const edits: Edit[] = [];
  const look = (node: DefaultTreeAdapterTypes.Node) => {
    if ('tagName' in node) {
      const isPicture = node.tagName === 'img';
      const name = isPicture ? 'src' : 'href';
      const value = node.attrs.find(a => a.name === name)?.value.trim();
      const place = node.sourceCodeLocation?.attrs?.[name];
      const url =
        (isPicture || node.tagName === 'a') &&
        value &&
        place &&
        change(value, isPicture);
      if (url) {
        edits.push({
          start: offset + place.startOffset,
          end: offset + place.endOffset,
          text: `${name}="${url
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')}"`,
        });
      }
    }
    if ('childNodes' in node) node.childNodes.forEach(look);
  };
  look(parseFragment(html, { sourceCodeLocationInfo: true }));
  return edits;
}

/**
 * Every address of a picture or a link, for `change` to give another one. Only the addresses are replaced, where the
 * parser found them, so that code and everything else keep every letter.
 */
function changeAddresses(
  tree: ReturnType<typeof fromMarkdown>,
  markdown: string,
  change: Change,
): Edit[] {
  const edits: Edit[] = [];
  const escape = (url: string) =>
    url.replace(/\(/g, '%28').replace(/\)/g, '%29');
  const move = (
    node: { url: string; position?: any },
    isPicture: boolean,
    place: RegExp,
    from = node.position.start.offset,
  ) => {
    const url = node.url && change(node.url, isPicture);
    if (!url) return;
    const found = place.exec(markdown.slice(from, node.position.end.offset));
    if (!found) return;
    const start = from + found.index + found[0].indexOf(found[1]);
    edits.push({ start, end: start + found[1].length, text: escape(url) });
  };

  const definitions = new Map<string, { url: string; title?: string | null }>();
  visit(tree, 'definition', node => {
    // The first one counts
    if (!definitions.has(node.identifier)) {
      definitions.set(node.identifier, node);
    }
  });
  visit(tree, node => {
    if (node.type === 'image') move(node, true, INLINE);
    if (node.type === 'link') {
      // After what it contains, which may be a picture with an address of its own
      move(node, false, INLINE, node.children.at(-1)?.position?.end.offset);
    }
    if (node.type === 'definition') move(node, false, DEFINED);
    if (node.type === 'imageReference') {
      // Gets the address itself: links can go by the same definition, and to somewhere else than the picture
      const { url: known, title } = definitions.get(node.identifier) ?? {};
      const url = known && change(known, true);
      if (!url) return;
      const start = node.position!.start.offset!;
      const end = node.position!.end.offset!;
      const text = markdown.slice(start, end).replace(LABEL, '');
      const quoted = title ? ` "${title.replace(/["\\]/g, '\\$&')}"` : '';
      edits.push({ start, end, text: `${text}](${escape(url)}${quoted})` });
    }
    if (node.type === 'html') {
      const start = node.position!.start.offset!;
      const html = markdown.slice(start, node.position!.end.offset);
      edits.push(...changeHtml(html, start, change));
    }
  });
  return edits;
}

/**
 * A README as it reads on GitHub. Its pictures and links are relative to the repository, and would be looked for in the
 * portal. `source` is the entity's source location; for another host than GitHub the text stays as it is.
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

  const tree = fromMarkdown(markdown);
  const edits = changeAddresses(tree, markdown, (url, isPicture) => {
    // The page about a picture on GitHub, which shows it there
    if (isPicture && BLOB.test(url)) return url.replace(BLOB, '$1/raw/');
    if (isPicture && url.startsWith('//')) return `https:${url}`;
    if (!url || ELSEWHERE.test(url)) return undefined;
    return new URL(url.replace(/^\/+/, ''), isPicture ? picture : page).href;
  });
  visit(tree, node => {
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
  return apply(markdown, edits);
}

/** Whether the portal lets pictures from there through: backend.csp in app-config.production.yaml. */
const isShown = (url: string) =>
  /^https:\/\/(github\.com|[^/?#]+\.(githubusercontent\.com|github\.io))\//i.test(
    url,
  );

/** Pictures from anywhere else, such as badges. */
export function picturesElsewhere(markdown: string): string[] {
  const found = new Set<string>();
  changeAddresses(fromMarkdown(markdown), markdown, (url, isPicture) => {
    if (isPicture && /^https?:\/\//i.test(url) && !isShown(url)) found.add(url);
    return undefined;
  });
  return [...found];
}

export function withPictures(
  markdown: string,
  addresses: Map<string, string>,
): string {
  return apply(
    markdown,
    changeAddresses(fromMarkdown(markdown), markdown, (url, isPicture) =>
      isPicture ? addresses.get(url) : undefined,
    ),
  );
}
