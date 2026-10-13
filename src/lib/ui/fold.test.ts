import { test, expect } from 'vitest';
import { foldRanges, isHiddenLine } from './fold';

const headings = [
  { line: 1, level: 1 },  // A
  { line: 3, level: 2 },  //   A.1
  { line: 5, level: 2 },  //   A.2
  { line: 7, level: 1 },  // B
];
// Simulated content lines between the headings.
const contentLines = [2, 4, 6];

test('folding a level-1 heading hides the whole section until the next level-1', () => {
  const ranges = foldRanges(headings, [1]);
  expect(ranges).toEqual([{ start: 1, end: 7 }]);
  // sub-headings and content in the section are hidden
  expect(isHiddenLine(3, ranges)).toBe(true);
  expect(isHiddenLine(5, ranges)).toBe(true);
  expect(isHiddenLine(2, ranges)).toBe(true);
  expect(isHiddenLine(6, ranges)).toBe(true);
  // the folded heading itself and the next same-or-higher heading are NOT
  expect(isHiddenLine(1, ranges)).toBe(false);
  expect(isHiddenLine(7, ranges)).toBe(false);
});

test('folding a level-2 heading hides only its own subsection', () => {
  const ranges = foldRanges(headings, [3]);
  expect(ranges).toEqual([{ start: 3, end: 5 }]);
  // content under A.1 is hidden
  expect(isHiddenLine(4, ranges)).toBe(true);
  // the SIBLING A.2 (same level) is the boundary, NOT hidden -- this is the
  // case the old flat-set helper got wrong by treating a sibling as a cycle.
  expect(isHiddenLine(5, ranges)).toBe(false);
  expect(isHiddenLine(1, ranges)).toBe(false);
  expect(isHiddenLine(7, ranges)).toBe(false);
});

test('folding a leaf heading folds an open-ended span (no sibling to stop at)', () => {
  const hs = [{ line: 1, level: 1 }, { line: 3, level: 2 }];
  const ranges = foldRanges(hs, [3]); // fold the leaf
  expect(ranges).toEqual([{ start: 3, end: Infinity }]);
  expect(isHiddenLine(1, ranges)).toBe(false);
  expect(isHiddenLine(3, ranges)).toBe(false);
  // content after the leaf IS in its (open) section
  expect(isHiddenLine(4, ranges)).toBe(true);
});

test('no folded headings hides nothing', () => {
  const ranges = foldRanges(headings, []);
  expect(ranges).toEqual([]);
  for (const l of [...headings.map((h) => h.line), ...contentLines]) {
    expect(isHiddenLine(l, ranges)).toBe(false);
  }
});
