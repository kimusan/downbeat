export interface FoldHeading { line: number; level: number; }
export interface FoldRange { start: number; end: number; }

// Returns the source-line span [start, end) for each folded heading's section.
// A folded heading's section runs until the next heading whose level is <= its
// own (or to Infinity if there is none). Returning spans (not a flat set of
// lines) is deliberate: the caller hides every [data-line] block whose line
// falls inside a span, so CONTENT blocks (paragraphs, lists, code) are hidden,
// not just sub-headings. The folded heading's own line is the inclusive start
// and is never hidden; `end` is the exclusive boundary.
export function foldRanges(headings: FoldHeading[], folded: number[]): FoldRange[] {
  const foldedSet = new Set(folded);
  const ranges: FoldRange[] = [];
  for (let i = 0; i < headings.length; i++) {
    const h = headings[i];
    if (!foldedSet.has(h.line)) continue;
    let end = Infinity;
    for (let j = i + 1; j < headings.length; j++) {
      if (headings[j].level <= h.level) { end = headings[j].line; break; }
    }
    ranges.push({ start: h.line, end });
  }
  return ranges;
}

// True if `line` is strictly inside some folded section (start < line < end),
// i.e. a block that should be hidden. The folded heading itself (line ===
// start) stays visible.
export function isHiddenLine(line: number, ranges: FoldRange[]): boolean {
  return ranges.some((r) => line > r.start && line < r.end);
}
