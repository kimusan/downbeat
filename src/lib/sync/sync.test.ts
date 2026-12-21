import { describe, it, expect } from 'vitest';
import { topForLine, prepareStamps, spanAtOffset, spanForLine, type LineStamp } from './sync';

// Stamps mimic the blocks a preview carries: a block starting at line 1
// (top 0px), one at line 5 (top 100px), and one at line 9 (top 240px).
// Blocks appear in source order, so both `line` and `top` ascend.
const stamps: LineStamp[] = [
  { line: 1, top: 0 },
  { line: 5, top: 100 },
  { line: 9, top: 240 },
];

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
    expect(spanAtOffset(byTop, 240).line).toBe(1);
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

describe('spanAtOffset', () => {
  // Fractional position for the preview -> editor direction: which block
  // the offset is in, the next block's line, and how far through the block.
  it('returns the block, the next block, and the fraction through it', () => {
    expect(spanAtOffset(stamps, 0)).toEqual({ line: 1, nextLine: 5, frac: 0 });
    expect(spanAtOffset(stamps, 50)).toEqual({ line: 1, nextLine: 5, frac: 0.5 });
    expect(spanAtOffset(stamps, 99)).toEqual({ line: 1, nextLine: 5, frac: 0.99 });
    expect(spanAtOffset(stamps, 100)).toEqual({ line: 5, nextLine: 9, frac: 0 });
    expect(spanAtOffset(stamps, 170)).toEqual({ line: 5, nextLine: 9, frac: 0.5 });
  });
  it('clamps inside the last block: no next span to interpolate into', () => {
    expect(spanAtOffset(stamps, 240)).toEqual({ line: 9, nextLine: null, frac: 0 });
    expect(spanAtOffset(stamps, 1000)).toEqual({ line: 9, nextLine: null, frac: 0 });
  });
  it('handles negative offsets and empty stamps', () => {
    expect(spanAtOffset(stamps, -10)).toEqual({ line: 1, nextLine: 5, frac: 0 });
    expect(spanAtOffset([], 10)).toEqual({ line: 1, nextLine: null, frac: 0 });
  });
  it('tolerates byTop entries sharing a source line (nested blocks)', () => {
    // byTop is not deduped: a blockquote and its inner p both carry line 7.
    // Between their tops the span is degenerate; the next real block follows.
    const nested: LineStamp[] = [
      { line: 1, top: 0 },
      { line: 7, top: 120 },
      { line: 7, top: 132 },
      { line: 9, top: 240 },
    ];
    const span = spanAtOffset(nested, 125);
    expect(span.line).toBe(7);
    expect(span.nextLine).toBe(7); // the inner p, same source line
    expect(span.frac).toBeCloseTo(5 / 12, 10);
    // The duplicate span collapses in the editor lerp (getTopForLineNumber(7)
    // - getTopForLineNumber(7) = 0), so the effective fraction is 0.
  });
});

describe('spanForLine', () => {
  // Block containing a source line for the editor -> preview direction.
  it('finds the containing block and the next block', () => {
    expect(spanForLine(stamps, 1)).toEqual({ line: 1, nextLine: 5 });
    expect(spanForLine(stamps, 3)).toEqual({ line: 1, nextLine: 5 });
    expect(spanForLine(stamps, 5)).toEqual({ line: 5, nextLine: 9 });
    expect(spanForLine(stamps, 8)).toEqual({ line: 5, nextLine: 9 });
    expect(spanForLine(stamps, 9)).toEqual({ line: 9, nextLine: null });
    expect(spanForLine(stamps, 999)).toEqual({ line: 9, nextLine: null });
  });
  it('handles line 0 and empty stamps', () => {
    expect(spanForLine(stamps, 0)).toEqual({ line: 1, nextLine: 5 });
    expect(spanForLine([], 3)).toEqual({ line: 1, nextLine: null });
  });
});
