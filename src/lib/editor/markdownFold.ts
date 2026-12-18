export interface MdFoldRange {
  start: number;  // 1-based; the chevron renders on this line
  end: number;    // 1-based inclusive; folding hides start+1..end
  kind: 'heading' | 'fence' | 'indent';
}

const ATX_HEADING = /^(#{1,6})(?:\s|$)/;
// Leading whitespace is stripped so fences indented inside list items fold
// too (CommonMark's 3-space rule would miss those).
const FENCE_OPEN = /^\s*(`{3,}|~{3,})(.*)$/;
const FENCE_CLOSE = /^\s*(`{3,}|~{3,})\s*$/;

// True when `rest` is a legal info string: fences may carry one after the
// marker, but a tilde fence's info string cannot contain backticks (and a
// closing fence never reaches this check, being bare).
function isOpenFence(marker: string, rest: string): boolean {
  if (marker.startsWith('`')) return true;
  return !rest.includes('`');
}

// Fold ranges for the whole document, sorted by start line. Heading sections
// follow the same semantics as the preview's ui/fold.ts: a heading's section
// ends just before the next heading of the same or higher level. Fenced code
// blocks fold from their opening fence to their closing fence (or the end of
// the document); fence interiors are never scanned for headings or fences.
// Degenerate ranges (end <= start) are never emitted, so a heading or fence
// with nothing foldable after it gets no chevron.
export function markdownFoldRanges(text: string): MdFoldRange[] {
  const lines = text.split(/\r?\n/);
  const ranges: MdFoldRange[] = [];

  const headings: { line: number; level: number }[] = [];
  // Open fence: marker character + minimum length. Lines strictly inside are
  // skipped for structure detection.
  let fence: { char: string; len: number; start: number } | null = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNo = i + 1;
    if (fence) {
      const close = FENCE_CLOSE.exec(line);
      if (close && close[1][0] === fence.char && close[1].length >= fence.len) {
        ranges.push({ start: fence.start, end: lineNo, kind: 'fence' });
        fence = null;
      }
      continue;
    }
    const open = FENCE_OPEN.exec(line);
    if (open && isOpenFence(open[1], open[2])) {
      fence = { char: open[1][0], len: open[1].length, start: lineNo };
      continue;
    }
    const m = ATX_HEADING.exec(line);
    if (m) headings.push({ line: lineNo, level: m[1].length });
  }
  if (fence) ranges.push({ start: fence.start, end: lines.length, kind: 'fence' });

  for (let i = 0; i < headings.length; i++) {
    const h = headings[i];
    let end = lines.length;
    for (let j = i + 1; j < headings.length; j++) {
      if (headings[j].level <= h.level) { end = headings[j].line - 1; break; }
    }
    if (end > h.line) ranges.push({ start: h.line, end, kind: 'heading' });
  }

  ranges.sort((a, b) => a.start - b.start);
  return ranges;
}
