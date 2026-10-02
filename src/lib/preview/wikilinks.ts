import type { Plugin } from 'unified';
import type { Root, Text, Link, Content } from 'mdast';
import { visit, SKIP } from 'unist-util-visit';

const WIKILINK = /\[\[([^\[\]]+?)\]\]/g;

// Splits text nodes on [[Target]] / [[Target|Alias]] into link nodes whose
// url is a safe fragment and whose data-wikilink carries the raw target. The
// preview intercepts clicks on [data-wikilink] and opens the file.
export const wikilinksPlugin: Plugin<[], Root, Root> = () => {
  return (tree: Root): void => {
    visit(tree, 'text', (node: Text, index, parent) => {
      if (index === undefined || !parent) return;
      const value = node.value;
      if (!value.includes('[[')) return;
      WIKILINK.lastIndex = 0;
      const pieces: Content[] = [];
      let last = 0;
      let m: RegExpExecArray | null;
      while ((m = WIKILINK.exec(value)) !== null) {
        if (m.index > last) pieces.push({ type: 'text', value: value.slice(last, m.index) });
        const raw = m[1];
        const bar = raw.indexOf('|');
        const target = (bar >= 0 ? raw.slice(0, bar) : raw).trim();
        const alias = (bar >= 0 ? raw.slice(bar + 1) : raw).trim();
        const link: Link = {
          type: 'link',
          url: '#db-wikilink',
          title: null,
          children: [{ type: 'text', value: alias || target }],
        };
        link.data = { hProperties: { 'data-wikilink': target } };
        pieces.push(link);
        last = m.index + m[0].length;
      }
      if (last < value.length) pieces.push({ type: 'text', value: value.slice(last) });
      (parent.children as Content[]).splice(index, 1, ...pieces);
      return SKIP;
    });
  };
};
