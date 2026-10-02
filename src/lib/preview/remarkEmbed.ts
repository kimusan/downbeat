import type { Plugin } from 'unified';
import type { Root, Content } from 'mdast';
import { visit, SKIP } from 'unist-util-visit';

const EMBED = /!\[\[([^\[\]]+?)\]\]/g;

// Turns ![[Target]] into a raw-html <div class="embed-placeholder"
// data-embed="Target"> so the post-pipeline expandEmbeds step can replace it
// with the file's content.
export const remarkEmbedPlugin: Plugin<[], Root, Root> = () => {
  return (tree: Root): void => {
    visit(tree, 'text', (node, index, parent) => {
      if (index === undefined || !parent) return;
      const value = node.value;
      if (!value.includes('![[')) return;
      EMBED.lastIndex = 0;
      const pieces: Content[] = [];
      let last = 0;
      let m: RegExpExecArray | null;
      while ((m = EMBED.exec(value)) !== null) {
        if (m.index > last) pieces.push({ type: 'text', value: value.slice(last, m.index) });
        const target = m[1].trim();
        pieces.push({
          type: 'html',
          value: `<div class="embed-placeholder" data-embed="${target.replace(/"/g, '&quot;')}"></div>`,
        });
        last = m.index + m[0].length;
      }
      if (last < value.length) pieces.push({ type: 'text', value: value.slice(last) });
      (parent.children as Content[]).splice(index, 1, ...pieces);
      return SKIP;
    });
  };
};
