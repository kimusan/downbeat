import { test, expect } from 'vitest';
import { htmlToMarkdown } from './htmlToMarkdown';

test('converts common rich-text HTML to markdown', () => {
  expect(htmlToMarkdown('<h1>Title</h1>')).toBe('# Title');
  expect(htmlToMarkdown('<p>Hello <b>world</b></p>')).toContain('Hello **world**');
  expect(htmlToMarkdown('<a href="https://x.y">link</a>')).toBe('[link](https://x.y)');
  expect(htmlToMarkdown('<ul><li>one</li><li>two</li></ul>')).toContain('- one');
});
