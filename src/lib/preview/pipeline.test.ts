import { describe, it, expect, beforeAll } from 'vitest';
import { renderMarkdown } from './pipeline';

describe('renderMarkdown', () => {
  beforeAll(async () => {
    await renderMarkdown('# warm', { theme: 'light' });
  });

  it('renders headings with data-line', async () => {
    const html = await renderMarkdown('# Title', { theme: 'light' });
    expect(html).toContain('<h1');
    expect(html).toContain('data-line="1"');
    expect(html).toContain('Title');
  });

  it('renders bold and italic', async () => {
    const html = await renderMarkdown('**bold** and *italic*', { theme: 'light' });
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('<em>italic</em>');
  });

  it('renders tables (GFM)', async () => {
    const md = '| a | b |\n| --- | --- |\n| 1 | 2 |';
    const html = await renderMarkdown(md, { theme: 'light' });
    // The line-number feature stamps block elements, so the table tag carries
    // a data-line attribute rather than being a bare <table>.
    expect(html).toMatch(/<table[^>]*data-line="1"/);
    expect(html).toContain('<th>a</th>');
    expect(html).toContain('<td>1</td>');
  });

  it('renders task lists (GFM)', async () => {
    const html = await renderMarkdown('- [x] done\n- [ ] open', { theme: 'light' });
    expect(html).toContain('checked');
    expect(html).toContain('type="checkbox"');
  });

  it('stamps task list items with their source line and enables the checkbox', async () => {
    const html = await renderMarkdown('- [ ] todo\n- [x] done', { theme: 'light' });
    expect(html).toContain('data-task-line="1"');
    expect(html).toContain('data-task-line="2"');
    // enabled for click routing: no disabled attribute on the inputs
    expect(html).not.toContain('disabled');
  });

  it('stamps nested task items with their own lines', async () => {
    const html = await renderMarkdown('- [ ] outer\n  - [ ] inner', { theme: 'light' });
    expect(html).toContain('data-task-line="1"');
    expect(html).toContain('data-task-line="2"');
  });

  it('does not stamp plain list items', async () => {
    const html = await renderMarkdown('- one\n- two', { theme: 'light' });
    expect(html).not.toContain('data-task-line');
  });

  it('renders strikethrough (GFM)', async () => {
    const html = await renderMarkdown('~~gone~~', { theme: 'light' });
    expect(html).toContain('<del>gone</del>');
  });

  it('renders footnotes', async () => {
    const md = 'Text[^1]\n\n[^1]: the note';
    const html = await renderMarkdown(md, { theme: 'light' });
    expect(html).toContain('footnote');
    expect(html).toContain('the note');
  });

  it('renders inline math as KaTeX', async () => {
    const html = await renderMarkdown('a $x^2$ b', { theme: 'light' });
    expect(html).toContain('katex');
  });

  it('renders block math as KaTeX display', async () => {
    // remark-math only treats $$ as display math when the delimiters are on
    // their own lines; single-line $$x$$ is parsed as inline math.
    const html = await renderMarkdown('$$\ne = mc^2\n$$', { theme: 'light' });
    expect(html).toContain('katex-display');
  });

  it('renders embedded html (raw) and preserves its class', async () => {
    const html = await renderMarkdown('<div class="x">hi</div>', { theme: 'light' });
    expect(html).toContain('<div class="x">hi</div>');
  });

  it('strips script tags from embedded html', async () => {
    const html = await renderMarkdown('before <script>evil()</script> after', { theme: 'light' });
    expect(html).not.toContain('<script');
    expect(html).toContain('before');
    expect(html).toContain('after');
  });

  it('strips event handlers from embedded html', async () => {
    const html = await renderMarkdown('<img src="x.png" onerror="alert(1)">', { theme: 'light' });
    expect(html).not.toContain('onerror');
    expect(html).toContain('x.png');
  });

  it('strips javascript: hrefs from embedded html', async () => {
    const html = await renderMarkdown('<a href="javascript:alert(1)">x</a>', { theme: 'light' });
    expect(html).not.toContain('javascript:');
  });

  it('highlights fenced code with shiki and keeps the language class', async () => {
    const html = await renderMarkdown('```js\nconst a = 1;\n```', { theme: 'light' });
    expect(html).toContain('language-js');
    expect(html).toContain('github-light');
    expect(html).toContain('<span style="color:');
  });

  it('falls back to plain text for unknown code languages', async () => {
    const html = await renderMarkdown('```notareallang\nx = 1\n```', { theme: 'light' });
    expect(html).toContain('x = 1');
  });

  it('stamps data-line on each block at the right source line', async () => {
    const md = '# H\n\npara one\n\npara two';
    const html = await renderMarkdown(md, { theme: 'light' });
    expect(html).toMatch(/<h1[^>]*data-line="1"/);
    expect(html).toMatch(/<p[^>]*data-line="3"/);
    expect(html).toMatch(/<p[^>]*data-line="5"/);
  });

  it('uses the dark shiki theme when requested', async () => {
    const light = await renderMarkdown('```js\nconst a = 1;\n```', { theme: 'light' });
    const dark = await renderMarkdown('```js\nconst a = 1;\n```', { theme: 'dark' });
    expect(light).not.toEqual(dark);
    expect(light).toContain('github-light');
    expect(dark).toContain('github-dark');
  });

  it('renders callouts from a blockquote with a type marker', async () => {
    const html = await renderMarkdown('> [!NOTE]\n> hello world', { theme: 'light' });
    expect(html).toMatch(/<blockquote[^>]*class="[^"]*callout callout-note[^"]*"/);
    expect(html).toContain('hello world');
    expect(html).not.toContain('[!NOTE]');
  });

  it('leaves a plain blockquote alone', async () => {
    const html = await renderMarkdown('> just a quote', { theme: 'light' });
    expect(html).not.toContain('callout');
    expect(html).toContain('just a quote');
  });

  it('renders wikilinks with a data-wikilink attribute', async () => {
    const html = await renderMarkdown('see [[guide/intro]] and [[other|the other]]', { theme: 'light' });
    expect(html).toContain('data-wikilink="guide/intro"');
    expect(html).toContain('data-wikilink="other"');
    expect(html).toContain('the other');
  });

  it('emits a mermaid placeholder for mermaid code fences', async () => {
    const html = await renderMarkdown('```mermaid\ngraph TD; A-->B;\n```', { theme: 'light' });
    expect(html).toMatch(/<div[^>]*class="[^"]*mermaid[^"]*"/);
    expect(html).toContain('graph TD');
  });

  it('renders an embed not-found note when no resolver is provided', async () => {
    const html = await renderMarkdown('before\n\n![[a]]\n\nafter', { theme: 'light' });
    expect(html).toContain('embed-not-found');
  });
});
