// GFM task marker on a list-item line: optional blockquote markers, the
// list prefix, then the bracket.
const TASK = /^(\s*(?:>\s?)*(?:[-*+]|\d+[.)])\s+)\[([ xX])\]/;

// Flip the task marker on one source line: [ ] -> [x], [x]/[X] -> [ ].
// Returns the new line, or null when the line is not a task item (the
// caller leaves such lines untouched).
export function flipTaskLine(line: string): string | null {
  const m = TASK.exec(line);
  if (!m) return null;
  const next = m[2] === ' ' ? 'x' : ' ';
  return line.slice(0, m[1].length) + `[${next}]` + line.slice(m[1].length + 3);
}
