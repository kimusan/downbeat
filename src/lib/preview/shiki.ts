import { createHighlighter, type Highlighter } from 'shiki';
import type { Plugin } from 'unified';
import { visit } from 'unist-util-visit';
import { fromHtml } from 'hast-util-from-html';
import type { Element, ElementContent, Nodes, Root } from 'hast';

export type ShikiTheme = 'github-light' | 'github-dark';
export type ShikiLike = Pick<Highlighter, 'codeToHtml' | 'getLoadedLanguages'>;

const LANGS = [
  'javascript', 'typescript', 'rust', 'python', 'bash', 'json', 'html',
  'css', 'yaml', 'markdown', 'go', 'java', 'c', 'cpp', 'csharp', 'sql',
  'toml', 'xml',
];

let highlighterPromise: Promise<ShikiLike> | null = null;

export function initShiki(): Promise<ShikiLike> {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighter({
      themes: ['github-light', 'github-dark'],
      langs: LANGS,
    });
  }
  return highlighterPromise;
}

function collectText(node: Element): string {
  let out = '';
  for (const child of node.children) {
    if (child.type === 'text') out += child.value;
    else if (child.type === 'element') out += collectText(child);
  }
  return out;
}

function langFromCodeEl(codeEl: Element): string {
  const classes = (codeEl.properties?.className ?? []) as string[];
  const match = classes.find((c) => typeof c === 'string' && c.startsWith('language-'));
  return match ? match.slice('language-'.length) : '';
}

export function shikiPlugin(shiki: ShikiLike, theme: ShikiTheme): Plugin<[], Root, Root> {
  return () => {
    return (tree: Root): void => {
      visit(tree, 'element', (node, index, parent) => {
        if (node.tagName !== 'pre' || !parent || typeof index !== 'number') return;
        const codeEl = node.children.find(
          (c): c is Element => c.type === 'element' && c.tagName === 'code',
        );
        if (!codeEl) return;
        // Skip math blocks. remark-math emits display math as
        // <pre><code class="language-math math-display">; without this guard
        // we would re-render it as shiki plain text and rehypeKatex (which
        // runs later) would never turn it into katex-display.
        const codeClasses = (codeEl.properties?.className ?? []) as string[];
        if (codeClasses.includes('language-math') || codeClasses.includes('language-mermaid')) return;
        const raw = collectText(codeEl);
        const lang = langFromCodeEl(codeEl);
        const useLang = shiki.getLoadedLanguages().includes(lang) ? lang : 'text';
        let html: string;
        try {
          html = shiki.codeToHtml(raw, { lang: useLang, theme });
        } catch {
          html = `<pre><code>${raw.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</code></pre>`;
        }
        const frag = fromHtml(html, { fragment: true });
        const root = frag.children[0];
        // shiki v4 emits `class="shiki <theme>"` but not a `language-*`
        // class; restore it on the <pre> so CSS can target a specific language.
        if (lang && root && root.type === 'element') {
          const el = root as Element;
          const cls = (el.properties?.className ?? []) as string[];
          const langClass = `language-${lang}`;
          if (!cls.includes(langClass)) {
            el.properties = { ...el.properties, className: [...cls, langClass] };
          }
        }
        // shiki's HTML has no source positions; copy the original pre's
        // position onto the replacement so lineNumbersPlugin (which runs
        // later) can stamp data-line for scroll sync and the TOC.
        if (node.position && root && root.type === 'element') {
          (root as Element & { position?: typeof node.position }).position = node.position;
        }
        (parent.children as Nodes[]).splice(index, 1, ...(frag.children as ElementContent[]));
      });
    };
  };
}
