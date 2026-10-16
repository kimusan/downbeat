import { fromHtml } from 'hast-util-from-html';
import type { Element, ElementContent, Root, RootContent } from 'hast';

const HEADING_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
// Elements whose presence as a child makes the parent a block container.
const BLOCK_ELEMENTS = new Set([
  ...HEADING_TAGS,
  'p', 'li', 'pre', 'ul', 'ol', 'blockquote', 'table', 'thead', 'tbody',
  'tfoot', 'tr', 'div', 'section', 'article', 'header', 'footer', 'main', 'aside',
]);
const INLINE_CODE_TAGS = new Set(['code', 'tt']);
// Elements that must never contribute pasted text (scripts, styles, page
// chrome). parse5 hoists head children (title, style) to the fragment root,
// so they must be skipped explicitly.
const SKIP_TAGS = new Set(['script', 'style', 'noscript', 'template', 'title', 'head', 'html']);

function inlineCodeContent(el: Element): string {
  let out = '';
  for (const child of el.children) {
    if (child.type === 'text') out += child.value;
    else if (child.type === 'element') out += inlineCodeContent(child);
  }
  return out;
}

function renderInline(node: ElementContent): string {
  if (node.type === 'text') return node.value;
  if (node.type !== 'element') return '';
  const { tagName, properties, children } = node;
  if (SKIP_TAGS.has(tagName)) return '';
  const kids = () => children.map(renderInline).join('');
  if (tagName === 'strong' || tagName === 'b') return `**${kids()}**`;
  if (tagName === 'em' || tagName === 'i') return `*${kids()}*`;
  if (tagName === 'a') {
    const href = typeof properties?.href === 'string' ? properties.href : '';
    const text = kids();
    if (!href) return text;
    return `[${text}](${href})`;
  }
  if (INLINE_CODE_TAGS.has(tagName)) {
    const raw = inlineCodeContent(node);
    return raw.includes('`') ? `"${raw.replace(/"/g, '\\"')}"` : `\`${raw}\``;
  }
  // Unknown wrapper: strip to its text.
  return kids();
}

function renderLi(li: Element): string {
  let out = '';
  for (const child of li.children) {
    if (child.type === 'element' && (child.tagName === 'ul' || child.tagName === 'ol')) {
      out += `\n  ${renderList(child, child.tagName === 'ol')}`;
    } else {
      out += renderInline(child);
    }
  }
  return out.trim();
}

function renderList(list: Element, ordered: boolean): string {
  const items = list.children.filter(
    (c): c is Element => c.type === 'element' && c.tagName === 'li',
  );
  return items
    .map((li, i) => `${ordered ? `${i + 1}. ` : '- '}${renderLi(li)}`)
    .join('\n');
}

function renderBlock(node: RootContent, depth = 0): string {
  if (node.type === 'text') {
    // Top-level (or stray) text becomes its own paragraph.
    const value = node.value.replace(/\s+/g, ' ').trim();
    return value ? value : '';
  }
  if (node.type !== 'element') return '';
  const { tagName, children } = node;
  const indent = '  '.repeat(depth);

  if (HEADING_TAGS.has(tagName)) {
    const level = Number(tagName.slice(1));
    const text = children.map(renderInline).join('').replace(/\s+/g, ' ').trim();
    return indent + `${'#'.repeat(level)} ${text}`;
  }
  if (tagName === 'pre') {
    let raw = '';
    for (const child of children) {
      if (child.type === 'element' && (child.tagName === 'code' || INLINE_CODE_TAGS.has(child.tagName))) {
        raw = inlineCodeContent(child);
      } else if (child.type === 'text') {
        raw += child.value;
      }
    }
    return `${indent}\`\`\`\n${raw.replace(/\n+$/, '')}\n\`\`\``;
  }
  if (tagName === 'ul' || tagName === 'ol') {
    return indent + renderList(node, tagName === 'ol');
  }
  // A block containing block-level children renders each on its own line.
  const hasBlockChild = children.some(
    (c) => c.type === 'element' && BLOCK_ELEMENTS.has(c.tagName),
  );
  if (hasBlockChild) {
    return children
      .map((c) => renderBlock(c, depth + 1))
      .filter((s) => s !== '')
      .join('\n\n');
  }
  // A leaf block (p, div, blockquote, ...) or unknown element: one line of
  // inline markdown (links, bold, code, plain text).
  return renderInline(node).replace(/\s+/g, ' ').trim();
}

export function htmlToMarkdown(html: string): string {
  const tree: Root = fromHtml(html, { fragment: true });
  return tree.children
    .map((child) => renderBlock(child))
    .filter((s) => s !== '')
    .join('\n\n');
}
