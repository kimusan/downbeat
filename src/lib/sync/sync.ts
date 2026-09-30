export interface LineStamp {
  line: number; // source line the block starts on
  top: number;  // block's offsetTop in px
}

// Both lookups find the last stamp whose key is <= target. `lineAtOffset`
// keys on `top` (a scroll offset falls inside the block whose top is just
// above it); `topForLine` keys on `line` (a source line lives inside the
// block that starts on the greatest stamped line at or below it). Stamps are
// ascending in both fields, so each is a binary search.
function lastKeyIndex(stamps: LineStamp[], target: number, key: 'top' | 'line'): number {
  let lo = 0;
  let hi = stamps.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (stamps[mid][key] <= target) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}

// Source line at the top of the preview for a given scroll offset.
export function lineAtOffset(stamps: LineStamp[], offset: number): number {
  if (stamps.length === 0) return 1;
  const idx = lastKeyIndex(stamps, offset, 'top');
  return idx < 0 ? stamps[0].line : stamps[idx].line;
}

// Top (px) of the block containing the given source line.
export function topForLine(stamps: LineStamp[], line: number): number {
  if (stamps.length === 0) return 0;
  const idx = lastKeyIndex(stamps, line, 'line');
  return idx < 0 ? stamps[0].top : stamps[idx].top;
}
