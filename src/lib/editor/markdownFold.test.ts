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
