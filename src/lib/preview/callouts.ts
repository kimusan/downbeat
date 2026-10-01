import type { Plugin } from 'unified';
import type { Root } from 'mdast';
import { visit } from 'unist-util-visit';

const TYPES = ['NOTE', 'TIP', 'IMPORTANT', 'WARNING', 'CAUTION'];
const MARKER = new RegExp(`^\\[!(${TYPES.join('|')})\\]`, 'i');

// A blockquote whose first paragraph is exactly `[!TYPE]` becomes a callout:
// the marker is stripped and the blockquote is tagged so CSS can style it.
export const calloutsPlugin: Plugin<[], Root, Root> = () => {
  return (tree: Root): void => {
    visit(tree, 'blockquote', (node) => {
      const first = node.children[0];
      if (!first || first.type !== 'paragraph') return;
      const text = first.children[0];
      if (!text || text.type !== 'text') return;
      const match = MARKER.exec(text.value.trim());
      if (!match) return;
      const type = match[1].toLowerCase();
      text.value = text.value.slice(text.value.indexOf(']') + 1).trimStart();
      if (text.value === '') (first.children as unknown[]).splice(0, 1);
      node.data = node.data ?? {};
      const data = node.data as { hProperties?: Record<string, unknown> };
      data.hProperties = { ...(data.hProperties ?? {}), className: ['callout', `callout-${type}`] };
    });
  };
};
