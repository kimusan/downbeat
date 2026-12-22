# Interactive Checkboxes + Change Markers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two features: (A) clicking a task checkbox in the preview flips `[ ]`/`[x]` in the source; (B) gutter bars marking lines changed/added since the last explicit save.

**Architecture:** Pure logic in tested modules (taskFlip, lineDiff, the lineNumbers plugin); DOM/Monaco wiring in components. Markers use a per-tab `markerBaseline` distinct from `savedContent` (which the dirty flag depends on): autosave keeps swapping `savedContent` but never the baseline.

**Tech Stack:** TypeScript, unified/hast, Monaco decorations, vitest.

**Spec:** `docs/superpowers/specs/2026-12-22-checkboxes-and-change-markers-design.md`

## Global Constraints

- No new settings, no new syntax, no preview scroll-sync anchor changes (do not touch the `data-line` stamp set that `refreshStamps` collects).
- `dirty` semantics unchanged: autosave still clears the dirty flag.
- No commit trailers of any kind; plain commit messages only.
- Checkbox flips go through `executeEdits` when an editor exists (undo/dirty work); direct content mutation only in the preview-only fallback.
- Marker recompute is debounced (~300ms) off the content-change path; the diff is O(trimmed region) via common prefix/suffix trimming before LCS.

## Review Focus

Failure modes the tests must pin:

1. `flipTaskLine` on a non-task line returns null (never mangles text). Task 2.
2. Regular (non-task) `li` elements get NO `data-task-line`; nested task items each get their own. Task 1.
3. Ordered-list tasks (`1. [ ]`) and uppercase `[X]` flip correctly. Task 2.
4. Equal-length edit regions classify as 'changed', pure inserts as 'added', identical input as all-null. Task 4.
5. Autosave writes the file but keeps markers; Ctrl+S clears them; external reload clears them. Tasks 5-6.

---

### Task 1: Stamp task list items; enable checkboxes

**Files:** Modify `src/lib/preview/lineNumbers.ts`; test `src/lib/preview/pipeline.test.ts`.

**Interfaces:** In `lineNumbersPlugin`, when visiting an element with `tagName === 'li'` whose first child is an `element` `input` with `properties.type === 'checkbox'`: set `data-task-line` on the `li` from `node.position.start.line`, and on the input remove `disabled` and set `tabindex: '-1'`. Do NOT add `data-line` (that set belongs to scroll sync).

- [ ] RED: pipeline test renders `- [ ] todo\n- [x] done` and expects `data-task-line="1"` and `data-task-line="2"` on the two `li`s, and a rendered input with no `disabled` attribute. A second assertion renders a plain list and expects NO `data-task-line`. A third renders a nested task (`- [ ] a\n  - [ ] b`) and expects both lines stamped.
- [ ] Run `npx vitest run src/lib/preview/pipeline.test.ts` → new tests fail.
- [ ] Implement in the existing `visit` pass (same callback; the `li` branch before/independent of the BLOCK_TAGS branch).
- [ ] Tests pass → commit `stamp task list items and enable preview checkboxes`.

### Task 2: taskFlip pure module

**Files:** Create `src/lib/preview/taskFlip.ts`; test `src/lib/preview/taskFlip.test.ts`.

**Interfaces:** `export function flipTaskLine(line: string): string | null`. Matches `/^(\s*(?:[-*+]|\d+[.)])\s+)\[([ xX])\]/`; `[ ]`→`[x]`, `[xX]`→`[ ]`; returns the new line with the same prefix; null when not a task item.

- [ ] RED tests: plain `[ ]` flips to `[x]` and back; `[X]` flips to `[ ]`; ordered `1. [ ]` flips; indented task flips preserving indent; `plain text`, `- not a task`, `- []empty brackets` (no space inside) → null.
- [ ] Implement; tests pass → commit `add flipTaskLine for preview checkbox clicks`.

### Task 3: Checkbox click routing

**Files:** Modify `src/lib/ui/SplitView.svelte` (in `onPreviewClick`).

**Interfaces:** At the top of `onPreviewClick`: if the event target is an `input[type='checkbox']`, `preventDefault()`, find the enclosing `li[data-task-line]` (closest), read the 1-based line. With `model.editor`: apply `flipTaskLine` to that source line via `model.editor.executeEdits` with a full-line range `(line,1)-(line,oldLen+1)` so undo/dirty/content pipeline run. Without an editor (preview-only): mutate `model.content` directly. If `flipTaskLine` returns null, do nothing.

- [ ] No unit test for the wiring (component); covered by the Task 7 live test. svelte-check clean.
- [ ] Commit `route preview checkbox clicks to source line flips`.

### Task 4: lineDiff pure module

**Files:** Create `src/lib/editor/lineDiff.ts`; test `src/lib/editor/lineDiff.test.ts`.

**Interfaces:** `export type LineStatus = 'added' | 'changed' | null;` and `export function lineDiff(baseline: string[], current: string[]): LineStatus[]` (one entry per current line). Algorithm: trim common prefix and suffix; LCS DP over the middle; walk matched pairs (null); between matches, pair unmatched baseline-run lines with unmatched current-run lines positionally up to `min(runA, runC)` as 'changed', leftovers as 'added'.

- [ ] RED tests: identical → all null; single line edited in the middle → one 'changed'; pure insert → 'added' at position; edit one line into two → one 'changed' + one 'added'; delete of a middle line → all null elsewhere; empty baseline → all 'added'; large doc with edit only at the end → correct status array length and content (also exercises suffix trimming).
- [ ] Implement; tests pass → commit `add lineDiff: per-line added/changed classification since a baseline`.

### Task 5: markerBaseline on the tab; checkpoint on explicit save

**Files:** Modify `src/lib/tabs/TabModel.svelte.ts`, `src/App.svelte`.

**Interfaces:** TabModel gets `markerBaseline = $state('')`, initialized in the constructor alongside `savedContent`, swapped in `setContent` and `reload` (load events), plus `checkpoint(): void` setting `markerBaseline = content`. `doSave` and `doSaveAs` call `tab.checkpoint()` next to the `savedContent` swap. The autosave path (which calls `doSave`) must NOT checkpoint: split `doSave` into the disk write plus an `explicit` flag (autosave calls the write-only path).

- [ ] RED test in `src/lib/tabs/tabs.test.ts` (existing suite, TabModel already tested there): editing content then `checkpoint()` — baseline follows; `reload` resets baseline; `setContent` (non-dirty) resets baseline.
- [ ] Implement; full tabs suite passes → commit `add per-tab marker baseline checkpointed only on explicit save`.

### Task 6: Marker decorations in the gutter

**Files:** Modify `src/lib/ui/SplitView.svelte`; CSS in `src/app.css`.

**Interfaces:** In SplitView, a `$effect` watches `model.content` and `model.markerBaseline`, debounces 300ms, computes `lineDiff(model.markerBaseline.split('\n'), model.content.split('\n'))`, and when `model.editor` exists sets margin decorations: `marginClassName: 'db-line-changed' | 'db-line-added'` per status line via a `createDecorationsCollection` owned by the effect (cleared on cleanup). CSS: `.db-line-changed { background: linear-gradient(to right, #d29922 0 3px, transparent 3px); }` and `.db-line-added` same with `#3fb950`, scoped under `.monaco-editor` if needed for specificity. Empty/identical diff → no decorations.

- [ ] svelte-check clean; existing suites still green (no behavior change covered by unit tests; live check in Task 7).
- [ ] Commit `paint changed/added gutter bars since last explicit save`.

### Task 7: Verification, live smoke test, review

- [ ] Full suite: `npx vitest run` all green; `npm run check` clean.
- [ ] Live test A: scratch file with `- [ ] one` / `- [x] two`; boot the app (dev server + debug binary, GDK_BACKEND=x11, snapshot/restore session.json around the run); click the preview checkbox via xdotool; OCR/capture confirms the source flipped (editor shows `[x] one`) and the preview re-rendered.
- [ ] Live test B: same session, type a new line and edit an existing line in the editor via xdotool key events; capture shows amber/green gutter bars; trigger Ctrl+S; capture shows bars cleared.
- [ ] Cleanup: kill app + vite child, free 5173, restore session.json.
- [ ] `review-package` + dispatch fresh whole-branch reviewer (read-only, no subagents), fix Critical/Important findings, then ask about merge.
