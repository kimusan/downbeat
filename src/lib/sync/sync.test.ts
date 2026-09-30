import { describe, it, expect } from 'vitest';
import { lineAtOffset, topForLine, type LineStamp } from './sync';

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
