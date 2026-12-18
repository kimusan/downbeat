export interface MdFoldRange {
  start: number;  // 1-based; the chevron renders on this line
  end: number;    // 1-based inclusive; folding hides start+1..end
  kind: 'heading' | 'fence' | 'indent';
}

const ATX_HEADING = /^(#{1,6})(?:\s|$)/;

// Fold ranges for the whole document, sorted by start line. Heading sections
// follow the same semantics as the preview's ui/fold.ts: a heading's section
// ends just before the next heading of the same or higher level. Degenerate
// ranges (end <= start) are never emitted, so a heading with nothing after it
// gets no chevron.
export function markdownFoldRanges(text: string): MdFoldRange[] {
  const lines = text.split(/\r?\n/);
  const ranges: MdFoldRange[] = [];

  const headings: { line: number; level: number }[] = [];
  for (let i = 0; i < lines.length; i++) {
    const m = ATX_HEADING.exec(lines[i]);
    if (m) headings.push({ line: i + 1, level: m[1].length });
  }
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
