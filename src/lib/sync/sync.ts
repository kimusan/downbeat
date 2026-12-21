export interface LineStamp {
  line: number; // source line the block starts on
  top: number;  // block's offsetTop in px
}

// Both lookups find the last stamp whose key is <= target. `spanAtOffset`
// keys on `top` (a scroll offset falls inside the block whose top is just
// above it); `topForLine` and `spanForLine` key on `line` (a source line
// lives inside the block that starts on the greatest stamped line at or
// below it). Stamps are ascending in both fields, so each is a binary
// search.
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

// Top (px) of the block containing the given source line.
export function topForLine(stamps: LineStamp[], line: number): number {
  if (stamps.length === 0) return 0;
  const idx = lastKeyIndex(stamps, line, 'line');
  return idx < 0 ? stamps[0].top : stamps[idx].top;
}

// Fractional block position for preview -> editor sync. The block the
// offset is in, the next block's source line (null for the last block:
// nothing to interpolate towards), and how far through the block the
// offset sits (0..1). Callers lerp the same fraction across the matching
// span in the other pane's coordinate space, which is what keeps
// positions mid-paragraph aligned instead of snapping to block tops.
export function spanAtOffset(
  stamps: LineStamp[],
  offset: number,
): { line: number; nextLine: number | null; frac: number } {
  if (stamps.length === 0) return { line: 1, nextLine: null, frac: 0 };
  const idx = lastKeyIndex(stamps, offset, 'top');
  const i = idx < 0 ? 0 : idx;
  const s = stamps[i];
  const next = stamps[i + 1] ?? null;
  if (!next) return { line: s.line, nextLine: null, frac: 0 };
  const span = next.top - s.top;
  const frac = span > 0 ? Math.min(1, Math.max(0, (offset - s.top) / span)) : 0;
  return { line: s.line, nextLine: next.line, frac };
}

// Block containing a source line and the next block's line, for
// editor -> preview sync: the editor reports an integer top line, the
// caller measures how far through the block span it has scrolled, and
// lerps the same fraction across the preview block tops.
export function spanForLine(
  stamps: LineStamp[],
  line: number,
): { line: number; nextLine: number | null } {
  if (stamps.length === 0) return { line: 1, nextLine: null };
  const idx = lastKeyIndex(stamps, line, 'line');
  const i = idx < 0 ? 0 : idx;
  const next = stamps[i + 1] ?? null;
  return { line: stamps[i].line, nextLine: next ? next.line : null };
}

// Build the two lookup arrays from stamps read in DOM order.
// `byTop` is sorted by top (for spanAtOffset, offset -> block span). In a
// single-column preview DOM order is already top-ascending, but sorting
// keeps it correct regardless of layout.
// `byLine` is deduped by source line (keeping the outer block, i.e. the
// smallest top, so nested blocks like blockquote > p do not land the
// editor ~1em inside a quote) and sorted by line (for topForLine,
// line -> top). Sorting by line is what breaks if a footnote definition
// reorders the blocks relative to source order, so we sort explicitly.
export function prepareStamps(
  dom: LineStamp[],
): { byTop: LineStamp[]; byLine: LineStamp[] } {
  const byTop = dom.slice().sort((a, b) => a.top - b.top);
  const outer = new Map<number, LineStamp>();
  for (const s of dom) {
    const cur = outer.get(s.line);
    if (!cur || s.top < cur.top) outer.set(s.line, s);
  }
  const byLine = [...outer.values()].sort((a, b) => a.line - b.line);
  return { byTop, byLine };
}
