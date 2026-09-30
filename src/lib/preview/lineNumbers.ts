import type { Plugin } from 'unified';
import { visit } from 'unist-util-visit';
import type { Root } from 'hast';

const BLOCK_TAGS = new Set([
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'p', 'pre', 'ul', 'ol', 'blockquote', 'table', 'hr', 'img', 'figure',
]);

// Stamps every block-level element with the source line it starts on.
// remark-rehype preserves source positions on hast nodes.
export const lineNumbersPlugin: Plugin<[], Root, Root> = () => {
  return (tree: Root): void => {
    visit(tree, 'element', (node, _index, parent) => {
      if (parent === null || !BLOCK_TAGS.has(node.tagName)) return;
      if (!node.position) return;
      node.properties = {
        ...(node.properties ?? {}),
        'data-line': String(node.position.start.line),
      };
    });
  };
};
