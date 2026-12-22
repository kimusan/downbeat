# Interactive checkboxes + editor change markers — design

Two features, chosen 2026-12-22. Decisions marked [decided] came from user
answers; the rest are design calls presented for validation.

## Feature A: clickable task checkboxes in the preview

**Intent:** clicking a `- [ ]` / `- [x]` checkbox in the preview flips the
marker in the source, so ticking off tasks never needs a trip to the editor.

**What exists:** remark-gfm renders task list items as
`<li><input type="checkbox" disabled>`; the preview styles them
(preview.css:82). Every block carries its start line via `data-line`
stamps, but `li` is not stamped (only `ul`), so a click today cannot know
which line to edit.

**Design:**

- `lineNumbersPlugin` (src/lib/preview/lineNumbers.ts) additionally stamps
  task `li` elements (li whose first child is the checkbox input) with
  `data-task-line="<start line>"` and removes the `disabled` property from
  the checkbox input. A dedicated attribute, deliberately NOT `data-line`,
  so the scroll-sync stamp set (refreshStamps collects `[data-line]`) is
  untouched; the freshly fixed sync must not shift under this feature.
  [decided: sync stays as-is per "wait on finer granularity"]
- Pure function `flipTaskLine(line: string): string | null`
  (src/lib/preview/taskFlip.ts): flips the first task marker on the line —
  regex on the GFM task syntax
  `/^(\s*(?:[-*+]|\d+[.)])\s+)\[([ xX])\]/`, `[ ]`→`[x]`, `[xX]`→`[ ]`;
  null when the line is not a task item. Handles indented and ordered-list
  tasks; nested items each carry their own line stamp.
- Click routing in SplitView's existing `onPreviewClick`: if the target is a
  task checkbox, preventDefault, resolve `data-task-line` from the
  enclosing li, apply `flipTaskLine` to that source line, and write the
  result back through the Monaco model via `executeEdits` so the flip is a
  real edit: undo works, dirty tracking works, the existing
  content-change pipeline re-renders the preview. In preview-only view
  (no live editor) fall back to mutating the tab content string directly.
- Keyboard safety: the input stays non-editable by our own click handling
  (preventDefault before native toggle); native space/enter toggling is
  suppressed because the preview container is not a form context and the
  input gets `tabindex="-1"` via the same plugin pass.
- No settings, no new syntax.

**Out of scope:** parent/child task cascading (checking a parent does not
tick sub-tasks), task progress counters, checkbox styling options.

## Feature B: change markers in the editor gutter

**Intent:** see at a glance which lines changed or were added since the
last explicit save.

**Decisions from user:**
- [decided] Markers clear on explicit save (Ctrl+S) only; the 20s autosave
  writes the file but keeps markers, so with autosave on the markers read
  as "changed since my last checkpoint" while the disk file stays current.
- [decided] Visual: thin colored gutter bar next to the line number
  (green = added, amber = changed). No line-background tint.

**Design:**

- Baseline: `savedContent` on TabModel, set when a file loads and replaced
  only on explicit save. Autosave must call the save path with a flag that
  skips the baseline swap. On save-all / tab close / revert the baseline
  follows the same rule (explicit actions swap, automatic ones do not).
- Pure diff module `src/lib/editor/lineDiff.ts`:
  `lineDiff(baseline: string[], current: string[]): LineStatus[]` mapping
  each current line to 'added' | 'changed' | null (unchanged). LCS on
  lines with common prefix/suffix trimming first (so a small edit in a
  large file does not run the quadratic DP on the whole document).
  Lines present in both but in the changed region are 'changed' only when
  their content differs from the aligned baseline line; purely moved
  blocks degrade to added at the new position (no move detection).
- Decoration: a `createDecorationsCollection` per editor; on content
  change (debounced, ~300ms) recompute `lineDiff` and set margin
  decorations (`marginClassName`) with CSS drawing a 3px bar (amber
  `.db-changed`, green `.db-added`). Cleared and recomputed when the
  baseline swaps (save) or the editor is created (tab switch back).
- Per tab: the baseline lives on the tab, so switching tabs shows each
  tab's own delta. Untitled tabs: baseline starts as the empty document.
- No settings; markers are always on.

**Out of scope:** deleted-line markers (VS Code's red triangle), word-level
(highlight within a line) diffs, git integration, per-marker tooltips.

## Shared notes

- Both features keep the project's module discipline: pure logic in
  tested modules (`taskFlip`, `lineDiff`, plugin behavior), DOM/Monaco
  wiring in components.
- Verification: vitest for the pure modules and the pipeline change
  (task li stamping), svelte-check, then one live app test each
  (click a checkbox in the preview; type in a tab and see bars appear,
  Ctrl+S clears them, autosave does not).
