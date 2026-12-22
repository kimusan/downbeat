import type { Plugin } from 'unified';
import { visit } from 'unist-util-visit';
import type { Root } from 'hast';

const BLOCK_TAGS = new Set([
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'p', 'pre', 'ul', 'ol', 'blockquote', 'table', 'hr', 'img', 'figure',
]);

// True for a task list item: li whose first child is the GFM checkbox input.
function isTaskItem(node: import('hast').Element): boolean {
  const first = node.children[0];
  return !!first && first.type === 'element' && first.tagName === 'input'
    && first.properties?.type === 'checkbox';
}

// Stamps every block-level element with the source line it starts on.
// remark-rehype preserves source positions on hast nodes.
// Task list items additionally get data-task-line and an enabled checkbox:
// the preview's click handler flips the marker on that exact source line.
// Deliberately NOT data-line: that attribute set belongs to scroll sync.
export const lineNumbersPlugin: Plugin<[], Root, Root> = () => {
  return (tree: Root): void => {
    visit(tree, 'element', (node, _index, parent) => {
      if (node.tagName === 'li' && isTaskItem(node) && node.position) {
        const input = node.children[0] as import('hast').Element;
        delete input.properties.disabled;
        input.properties.tabindex = '-1';
        node.properties = {
          ...(node.properties ?? {}),
          'data-task-line': String(node.position.start.line),
        };
        return;
      }
      if (parent === null || !BLOCK_TAGS.has(node.tagName)) return;
      if (!node.position) return;
      node.properties = {
        ...(node.properties ?? {}),
        'data-line': String(node.position.start.line),
      };
    });
  };
};
