import { test, expect, vi } from 'vitest';

vi.mock('../preview/pipeline', () => ({
  renderMarkdown: async (t: string) => `<p>${t}</p>`,
}));

import { toStandaloneHtml } from './exportHtml';

test('produces a full standalone document with inlined CSS and the rendered body', async () => {
  const html = await toStandaloneHtml('hello', 'light', 'body{color:red}');
  expect(html).toMatch(/^<!doctype html>/i);
  expect(html).toContain('<head>');
  expect(html).toContain('<style>');
  expect(html).toContain('body{color:red}');
  expect(html).toContain('<p>hello</p>');
  expect(html).toContain('</html>');
});
