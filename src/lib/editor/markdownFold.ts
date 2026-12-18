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
const LIST_ITEM = /^\s*(?:[-*+]|\d+[.)])(?:\s|$)/;

// Indentation width: leading spaces count 1, tabs 4.
function indentWidth(line: string): number {
  const ws = /^[ \t]*/.exec(line)![0];
  let w = 0;
  for (const c of ws) w += c === '\t' ? 4 : 1;
  return w;
}

// True when `rest` is a legal info string. CommonMark: a backtick fence's
// info string may not contain backticks (```code``` is inline code, not a
// fence); a tilde fence's info string may contain anything.
function isOpenFence(marker: string, rest: string): boolean {
  return marker.startsWith('`') ? !rest.includes('`') : true;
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
  // skipped for heading detection.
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
  // An unterminated fence folds to the last line, unless it opened on the
  // last line itself (the transient state while typing ``` at EOF): then
  // there is nothing to fold and no range is emitted.
  if (fence && lines.length > fence.start) {
    ranges.push({ start: fence.start, end: lines.length, kind: 'fence' });
  }

  for (let i = 0; i < headings.length; i++) {
    const h = headings[i];
    let end = lines.length;
    for (let j = i + 1; j < headings.length; j++) {
      if (headings[j].level <= h.level) { end = headings[j].line - 1; break; }
    }
    if (end > h.line) ranges.push({ start: h.line, end, kind: 'heading' });
  }

  ranges.push(...indentRanges(lines));

  ranges.sort((a, b) => a.start - b.start);
  return ranges;
}

// List folds, reproducing the chevrons Monaco's fallback indentation folding
// puts on list items with sub-items. Only list-item lines open ranges; a fold
// starts at a list item whose next non-blank line is more indented and closes
// at the previous non-blank line before the indentation drops back to (or
// below) the opener's. Blank lines never close a fold. Fence lines take part
// like ordinary lines, exactly as the fallback treated them: skipping them
// would strip the chevron from list items whose child content is an indented
// code block, and would let a top-level code block after a list be swallowed
// as list children.
function indentRanges(lines: string[]): MdFoldRange[] {
  // First non-blank line number after `i`, or null at end of document.
  const nextNonBlank = (i: number): number | null => {
    for (let j = i + 1; j < lines.length; j++) {
      if (lines[j].trim() !== '') return j + 1;
    }
    return null;
  };

  const ranges: MdFoldRange[] = [];
  const open: { indent: number; start: number }[] = [];
  let prevNonBlank = 0;
  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    const line = lines[i];
    if (line.trim() === '') continue;
    const ind = indentWidth(line);
    while (open.length > 0 && ind <= open[open.length - 1].indent) {
      const e = open.pop()!;
      if (prevNonBlank > e.start) ranges.push({ start: e.start, end: prevNonBlank, kind: 'indent' });
    }
    if (LIST_ITEM.test(line)) {
      const next = nextNonBlank(i);
      if (next !== null && indentWidth(lines[next - 1]) > ind) {
        open.push({ indent: ind, start: lineNo });
      }
    }
    prevNonBlank = lineNo;
  }
  while (open.length > 0) {
    const e = open.pop()!;
    if (prevNonBlank > e.start) ranges.push({ start: e.start, end: prevNonBlank, kind: 'indent' });
  }
  return ranges;
}
