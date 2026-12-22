import { test, expect } from 'vitest';
import { lineDiff } from './lineDiff';

test('identical input is all null', () => {
  const b = ['a', 'b', 'c'];
  expect(lineDiff(b, [...b])).toEqual([null, null, null]);
});

test('a single edited line is changed', () => {
  const r = lineDiff(['a', 'b', 'c'], ['a', 'B', 'c']);
  expect(r).toEqual([null, 'changed', null]);
});

test('a pure insert is added', () => {
  const r = lineDiff(['a', 'c'], ['a', 'b', 'c']);
  expect(r).toEqual([null, 'added', null]);
});

test('a huge rewrite skips LCS and pairs positionally', () => {
  const base = Array.from({ length: 3000 }, (_, i) => `old ${i}`);
  const cur = Array.from({ length: 3200 }, (_, i) => `new ${i}`);
  const r = lineDiff(base, cur);
  expect(r).toHaveLength(3200);
  expect(r[0]).toBe('changed');
  expect(r[2999]).toBe('changed');
  expect(r[3000]).toBe('added');
  expect(r[3199]).toBe('added');
  // and a huge edit that is really all-new content still marks all added
  const r2 = lineDiff([], cur);
  expect(r2.every((s) => s === 'added')).toBe(true);
});

test('a trailing addition after a middle change is marked added', () => {
  const r = lineDiff(['a', 'b', 'c'], ['a', 'B', 'c', 'new']);
  expect(r).toEqual([null, 'changed', null, 'added']);
});

test('trailing additions after a changed first line are all added', () => {
  const r = lineDiff(['a', 'b'], ['A', 'b', 'x', 'y']);
  expect(r).toEqual(['changed', null, 'added', 'added']);
});

test('one line edited into two is one changed plus one added', () => {
  const r = lineDiff(['a', 'b', 'c'], ['a', 'B1', 'B2', 'c']);
  expect(r).toEqual([null, 'changed', 'added', null]);
});

test('a deleted line leaves the rest null', () => {
  const r = lineDiff(['a', 'b', 'c'], ['a', 'c']);
  expect(r).toEqual([null, null]);
});

test('empty baseline marks every current line added', () => {
  expect(lineDiff([], ['x', 'y'])).toEqual(['added', 'added']);
  expect(lineDiff(['x'], [])).toEqual([]);
});

test('edit only at the end of a large document (suffix trimming)', () => {
  const base = Array.from({ length: 200 }, (_, i) => `line ${i}`);
  const cur = [...base];
  cur[199] = 'line 199!';
  const r = lineDiff(base, cur);
  expect(r).toHaveLength(200);
  expect(r.filter((s) => s !== null)).toEqual(['changed']);
  expect(r[199]).toBe('changed');
});
