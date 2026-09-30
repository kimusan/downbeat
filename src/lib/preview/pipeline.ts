import { unified, type Plugin } from 'unified';
import type { Root } from 'mdast';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkFootnote from 'remark-footnotes';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import rehypeKatex from 'rehype-katex';
import rehypeStringify from 'rehype-stringify';
import 'katex/dist/katex.min.css';
import { lineNumbersPlugin } from './lineNumbers';
import { initShiki, shikiPlugin, type ShikiTheme } from './shiki';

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
  opts: { theme: PreviewTheme },
): Promise<string> {
  await ensureReady();
  const shiki = await initShiki();
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath)
    .use(footnote)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(shikiPlugin(shiki, THEME_MAP[opts.theme]))
    .use(lineNumbersPlugin)
    // rehype-katex never throws: it catches KaTeX errors and emits a
    // katex-error fallback, so no throwOnError option is needed (nor accepted).
    .use(rehypeKatex)
    .use(rehypeStringify);
  const result = await processor.process(text);
  return String(result);
}
