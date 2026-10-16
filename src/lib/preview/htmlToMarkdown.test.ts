import { test, expect } from 'vitest';
import { htmlToMarkdown } from './htmlToMarkdown';

test('converts common rich-text HTML to markdown', () => {
  expect(htmlToMarkdown('<h1>Title</h1>')).toBe('# Title');
  expect(htmlToMarkdown('<p>Hello <b>world</b></p>')).toContain('Hello **world**');
  expect(htmlToMarkdown('<a href="https://x.y">link</a>')).toBe('[link](https://x.y)');
  expect(htmlToMarkdown('<ul><li>one</li><li>two</li></ul>')).toContain('- one');
});

test('drops non-content elements (scripts, styles, page title) from the output', () => {
  const full = '<!doctype html><html><head><title>My Page</title><style>b{color:red}</style></head><body><p>Body <b>bold</b></p></body></html>';
  const out = htmlToMarkdown(full);
  expect(out).toContain('Body **bold**');
  expect(out).not.toContain('My Page');
  expect(out).not.toContain('color');
});
