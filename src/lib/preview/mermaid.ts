import type { Plugin } from 'unified';
import type { Root, Element, Text } from 'hast';
import { visit, SKIP } from 'unist-util-visit';

// Turns a <pre><code class="language-mermaid"> into a <div class="mermaid">
// holding the raw source as escaped text. SplitView lazy-renders the SVG
// client-side; keeping the source in the placeholder is what it renders.
export const mermaidPlugin: Plugin<[], Root, Root> = () => {
  return (tree: Root): void => {
    visit(tree, 'element', (node: Element, index, parent) => {
      if (node.tagName !== 'pre' || !parent || typeof index !== 'number') return;
      const code = node.children.find(
        (c): c is Element => c.type === 'element' && c.tagName === 'code',
      );
      const cls = (code?.properties?.className ?? []) as string[];
      if (!cls.includes('language-mermaid')) return;
      const div: Element = {
        type: 'element',
        tagName: 'div',
        properties: { className: ['mermaid'] },
        children: [{ type: 'text', value: collectText(code) } as Text],
      };
      const pos = (node as Element & { position?: unknown }).position;
      if (pos) (div as Element & { position?: unknown }).position = pos;
      (parent.children as unknown[]).splice(index, 1, div);
      return SKIP;
    });
  };
};

function collectText(el: Element | undefined): string {
  if (!el) return '';
  let out = '';
  for (const c of el.children) {
    if (c.type === 'text') out += c.value;
    else if (c.type === 'element') out += collectText(c);
  }
  return out;
}
