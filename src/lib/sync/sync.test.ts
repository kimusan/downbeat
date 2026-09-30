import { describe, it, expect } from 'vitest';
import { lineAtOffset, topForLine, prepareStamps, type LineStamp } from './sync';

// Stamps mimic the blocks a preview carries: a block starting at line 1
// (top 0px), one at line 5 (top 100px), and one at line 9 (top 240px).
// Blocks appear in source order, so both `line` and `top` ascend.
const stamps: LineStamp[] = [
  { line: 1, top: 0 },
  { line: 5, top: 100 },
  { line: 9, top: 240 },
];

describe('lineAtOffset', () => {
  it('returns the first block line at the top of the document', () => {
    expect(lineAtOffset(stamps, 0)).toBe(1);
  });
  it('returns the line of the block containing the offset', () => {
    expect(lineAtOffset(stamps, 50)).toBe(1);   // inside block 1 (0..100)
    expect(lineAtOffset(stamps, 100)).toBe(5);  // exactly block 5's top
    expect(lineAtOffset(stamps, 150)).toBe(5);  // inside block 5 (100..240)
    expect(lineAtOffset(stamps, 240)).toBe(9);  // exactly block 9's top
  });
  it('returns the last block line for offsets past the document', () => {
    expect(lineAtOffset(stamps, 100000)).toBe(9);
  });
  it('returns the first block line for offsets above the first block', () => {
    expect(lineAtOffset(stamps, -50)).toBe(1);
  });
  it('returns 1 for an empty stamp list', () => {
    expect(lineAtOffset([], 50)).toBe(1);
  });
});

describe('topForLine', () => {
  it('returns the top of the block containing the line', () => {
    expect(topForLine(stamps, 1)).toBe(0);
    expect(topForLine(stamps, 3)).toBe(0);    // line 3 is inside block 1
    expect(topForLine(stamps, 5)).toBe(100);
    expect(topForLine(stamps, 7)).toBe(100);  // line 7 is inside block 5
    expect(topForLine(stamps, 9)).toBe(240);
  });
  it('returns the last matching block top for lines past the last block', () => {
    expect(topForLine(stamps, 999)).toBe(240);
  });
  it('returns the first block top for lines below the first block', () => {
    expect(topForLine(stamps, 0)).toBe(0);
  });
  it('returns 0 for an empty stamp list', () => {
    expect(topForLine([], 5)).toBe(0);
  });
});

describe('prepareStamps', () => {
  it('sorts byTop by top and byLine by line for a def-before-ref doc', () => {
    // Footnote definition on line 1, ref on line 3; the footnote section
    // renders last (highest top) but carries line 1. DOM order is top-ascending.
    const raw = [
      { line: 3, top: 0 },
      { line: 5, top: 100 },
      { line: 1, top: 240 },
    ];
    const { byTop, byLine } = prepareStamps(raw);
    expect(byTop.map((s) => s.top)).toEqual([0, 100, 240]);
    expect(byLine.map((s) => s.line)).toEqual([1, 3, 5]);
    // The lookups now agree with the array each needs.
    expect(lineAtOffset(byTop, 240)).toBe(1);
    expect(topForLine(byLine, 3)).toBe(0);
  });
  it('dedupes nested blocks to the outer (smallest top)', () => {
    const raw = [
      { line: 7, top: 120 }, // blockquote
      { line: 7, top: 132 }, // inner p, same source line
    ];
    const { byLine } = prepareStamps(raw);
    expect(byLine.map((s) => s.line)).toEqual([7]);
    expect(byLine.map((s) => s.top)).toEqual([120]);
  });
});
