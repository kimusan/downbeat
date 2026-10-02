import { unified, type Plugin } from 'unified';
import type { Root } from 'mdast';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkFootnote from 'remark-footnotes';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import rehypeKatex from 'rehype-katex';
import rehypeStringify from 'rehype-stringify';
import 'katex/dist/katex.min.css';
import { lineNumbersPlugin } from './lineNumbers';
import { calloutsPlugin } from './callouts';
import { wikilinksPlugin } from './wikilinks';
import { remarkEmbedPlugin } from './remarkEmbed';
import { expandEmbeds } from './embed';
import { initShiki, shikiPlugin, type ShikiTheme } from './shiki';
import { mermaidPlugin } from './mermaid';

// The default schema is GitHub-flavored: it drops classes, inline styles, and
// data-* attributes. We re-add exactly what our own plugins (shiki coloring,
// the data-line scroll-sync stamp) and raw HTML users need, and nothing else.
// This runs BEFORE shiki/katex/lineNumbers, so those trusted outputs are
// never touched — only the document's raw HTML gets sanitized.
const baseAttrs = defaultSchema.attributes ?? {};
const sanitizeSchema = {
  ...defaultSchema,
  attributes: {
    ...baseAttrs,
    '*': [...(baseAttrs['*'] ?? []), 'className', 'style', 'data*'],
  },
};

export type PreviewTheme = 'light' | 'dark';

// remark-footnotes@4 ships against unified@10/@types/mdast@3, whose
// Transformer type is not assignable to unified@11's. The runtime plugin is
// compatible; bridge the version skew with a cast.
const footnote: Plugin<[], Root, Root> = remarkFootnote as unknown as Plugin<[], Root, Root>;

const THEME_MAP: Record<PreviewTheme, ShikiTheme> = {
  light: 'github-light',
  dark: 'github-dark',
};

let ready: Promise<void> | null = null;

function ensureReady(): Promise<void> {
  if (!ready) ready = initShiki().then(() => undefined);
  return ready;
}

export async function renderMarkdown(
  text: string,
  opts: {
    theme: PreviewTheme;
    resolveEmbed?: (target: string) => Promise<string | null>;
    expandEmbeds?: boolean;
  },
): Promise<string> {
  await ensureReady();
  const shiki = await initShiki();
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath)
    .use(footnote)
    .use(calloutsPlugin)
    .use(remarkEmbedPlugin)
    .use(wikilinksPlugin)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(mermaidPlugin)
    .use(rehypeSanitize, sanitizeSchema)
    .use(shikiPlugin(shiki, THEME_MAP[opts.theme]))
    .use(lineNumbersPlugin)
    // rehype-katex never throws: it catches KaTeX errors and emits a
    // katex-error fallback, so no throwOnError option is needed (nor accepted).
    .use(rehypeKatex)
    .use(rehypeStringify);
  const result = await processor.process(text);
  let html = String(result);
  if (opts.expandEmbeds !== false && html.includes('embed-placeholder')) {
    const resolve = (t: string) =>
      opts.resolveEmbed ? opts.resolveEmbed(t) : Promise.resolve<string | null>(null);
    html = await expandEmbeds(html, resolve, 3);
  }
  return html;
}
