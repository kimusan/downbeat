import { test, expect } from 'vitest';
import { markdownFoldRanges } from './markdownFold';

const doc = [
  '# A',        // 1
  'intro',      // 2
  '## A.1',     // 3
  'text',       // 4
  '## A.2',     // 5
  'text',       // 6
  '# B',        // 7
].join('\n');

test('heading folds nest by level', () => {
  const r = markdownFoldRanges(doc);
  expect(r).toContainEqual({ start: 1, end: 6, kind: 'heading' }); // # A through A.2's text
  expect(r).toContainEqual({ start: 3, end: 4, kind: 'heading' }); // ## A.1
  expect(r).toContainEqual({ start: 5, end: 6, kind: 'heading' }); // ## A.2
  expect(r).toHaveLength(3); // '# B' has nothing after it: no range
});

test('heading at EOF emits no range', () => {
  expect(markdownFoldRanges('# Lone')).toEqual([]);
  expect(markdownFoldRanges('')).toEqual([]);
});

test('CRLF text folds identically', () => {
  expect(markdownFoldRanges(doc.replace(/\n/g, '\r\n')))
    .toEqual(markdownFoldRanges(doc));
});

test('fenced code block folds from opening to closing fence', () => {
  const doc2 = '```js\nlet a = 1;\nlet b = 2;\n```\nafter';
  expect(markdownFoldRanges(doc2)).toEqual([{ start: 1, end: 4, kind: 'fence' }]);
});

test('tilde fences and trailing spaces close correctly', () => {
  const doc2 = '~~~\ncode\n~~~   \n';
  expect(markdownFoldRanges(doc2)).toEqual([{ start: 1, end: 3, kind: 'fence' }]);
});

test('unterminated fence folds to end of document', () => {
  const doc2 = 'text\n```\ncode\nmore code';
  expect(markdownFoldRanges(doc2)).toEqual([{ start: 2, end: 4, kind: 'fence' }]);
});

test('headings inside a fence are not structure', () => {
  const doc2 = '# Real\n```md\n# Fake\n```\ntail';
  const r = markdownFoldRanges(doc2);
  expect(r).toContainEqual({ start: 1, end: 5, kind: 'heading' }); // section includes the fence
  expect(r).toContainEqual({ start: 2, end: 4, kind: 'fence' });
  expect(r.filter((x) => x.kind === 'heading')).toHaveLength(1);
});

const list = [
  '- main',      // 1
  '  - sub',     // 2
  '  - sub',     // 3
  '- next main', // 4
].join('\n');

test('list item with sub-items folds the sub-items', () => {
  const r = markdownFoldRanges(list);
  expect(r).toEqual([{ start: 1, end: 3, kind: 'indent' }]); // '- next main' has no children
});

test('nested lists produce nested indent ranges', () => {
  const doc2 = '- a\n  - b\n    - c\n  - d\n';
  const r = markdownFoldRanges(doc2).filter((x) => x.kind === 'indent');
  expect(r).toEqual([{ start: 1, end: 4, kind: 'indent' }, { start: 2, end: 3, kind: 'indent' }]);
});

test('blank lines inside a list do not break the fold', () => {
  const doc2 = '- a\n\n  - sub\n';
  expect(markdownFoldRanges(doc2)).toContainEqual({ start: 1, end: 3, kind: 'indent' });
});

test('indented continuation lines do not open indent ranges themselves', () => {
  const doc2 = 'paragraph:\n    continuation, not a list\n';
  expect(markdownFoldRanges(doc2)).toEqual([]);
});

test('a lone opening fence at EOF emits no range', () => {
  expect(markdownFoldRanges('text\n```')).toEqual([]);
});

test('a line starting with triple backticks around text does not open a fence', () => {
  const doc2 = '```code``` is inline code\n\n# Real\n\ntext';
  expect(markdownFoldRanges(doc2)).toEqual([{ start: 3, end: 5, kind: 'heading' }]);
});

test('tilde fence info strings may contain backticks', () => {
  const doc2 = '~~~ js`x\ncode\n~~~';
  expect(markdownFoldRanges(doc2)).toEqual([{ start: 1, end: 3, kind: 'fence' }]);
});

test('list item containing an indented fenced block keeps its chevron', () => {
  const doc2 = '- item\n  ```js\n  code\n  ```\n- next';
  const r = markdownFoldRanges(doc2);
  expect(r).toContainEqual({ start: 1, end: 4, kind: 'indent' });
  expect(r).toContainEqual({ start: 2, end: 4, kind: 'fence' });
});

test('a code block after a list does not become the list item child', () => {
  const doc2 = '- a\n\n```\nx\n```\n\n  - sub';
  const r = markdownFoldRanges(doc2).filter((x) => x.kind === 'indent');
  expect(r).toEqual([]);
});
