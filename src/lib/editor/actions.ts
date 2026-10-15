import * as monaco from 'monaco-editor';

type Editor = monaco.editor.IStandaloneCodeEditor;
type Edit = monaco.editor.ISingleEditOperation;

// Wrap each line of the selection (or the current line when collapsed) with
// before/after. One undo step: a single executeEdits call.
export function wrapLine(editor: Editor, before: string, after: string): void {
  const model = editor.getModel();
  if (!model) return;
  const sel = editor.getSelection();
  if (!sel) return;
  const edits: Edit[] = [];
  for (let line = sel.startLineNumber; line <= sel.endLineNumber; line++) {
    const content = model.getLineContent(line);
    edits.push({
      range: new monaco.Range(line, 1, line, content.length + 1),
      text: before + content + after,
    });
  }
  editor.executeEdits('format', edits);
}

// Wrap the current selection in before/after. A collapsed selection inserts
// the empty pair with the caret between the two markers.
export function surroundSelection(editor: Editor, before: string, after: string): void {
  const model = editor.getModel();
  if (!model) return;
  const sel = editor.getSelection();
  if (!sel) return;
  if (sel.startLineNumber !== sel.endLineNumber) {
    wrapLine(editor, before, after);
    return;
  }
  const { startLineNumber: line, startColumn: start, endColumn: end } = sel;
  const range = new monaco.Range(line, start, line, end);
  const selected = model.getValueInRange(range);
  if (selected) {
    editor.executeEdits('format', [{ range, text: before + selected + after }]);
    // Keep the inner text selected so the user can re-wrap or keep editing.
    editor.setSelection(
      new monaco.Range(line, start + before.length, line, start + before.length + selected.length),
    );
  } else {
    editor.executeEdits('format', [{ range, text: before + after }]);
    editor.setSelection(new monaco.Range(line, start + before.length, line, start + before.length));
  }
}

// Add or remove `prefix` at the start of each line in the selection (or the
// current line when collapsed). A line is stripped only when every affected
// line already starts with the prefix; one undo step either way.
export function toggleLinePrefix(editor: Editor, prefix: string): void {
  const model = editor.getModel();
  if (!model) return;
  const sel = editor.getSelection();
  if (!sel) return;
  const startLine = sel.startLineNumber;
  const endLine = sel.endLineNumber;
  const lines: string[] = [];
  for (let line = startLine; line <= endLine; line++) {
    lines.push(model.getLineContent(line));
  }
  const allPrefixed = lines.every((l) => l.startsWith(prefix));
  const edits: Edit[] = lines.map((content, i) => {
    const line = startLine + i;
    const text = allPrefixed ? content.slice(prefix.length) : prefix + content;
    return { range: new monaco.Range(line, 1, line, content.length + 1), text };
  });
  editor.executeEdits('format', edits);
}

// Insert a minimal markdown table at the caret (on its own line if the caret
// is mid-line) and place the caret in the first cell of the header row.
const TABLE_TEMPLATE = '|  |  |\n| --- | --- |\n|  |  |';

export function insertTable(editor: Editor): void {
  const model = editor.getModel();
  if (!model) return;
  const sel = editor.getSelection();
  if (!sel) return;
  const pos = sel.getPosition();
  const lineContent = model.getLineContent(pos.lineNumber);
  const lead = lineContent.slice(0, pos.column - 1) ? '\n' : '';
  editor.executeEdits('format', [
    {
      range: new monaco.Range(pos.lineNumber, pos.column, pos.lineNumber, pos.column),
      text: lead + TABLE_TEMPLATE,
    },
  ]);
  const firstLine = pos.lineNumber + (lead ? 1 : 0);
  editor.setSelection(new monaco.Range(firstLine, 3, firstLine, 3));
}
