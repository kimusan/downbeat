# Editor Markdown Folding (Stage 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Heading, code-fence, and list folding in the Monaco editor, via a folding range provider for markdown.

**Architecture:** A pure module computes fold ranges from raw markdown text (no Monaco dependency), tested in isolation; a thin provider adapter in `monacoSetup.ts` feeds those ranges to Monaco. Registering a provider replaces Monaco's fallback indentation folding, so the module also emits the list ranges that keep today's list chevrons working. Each range carries a `kind` so stage 2 (editor→preview fold sync) can map only heading folds onto the preview.

**Tech Stack:** TypeScript, Monaco 0.57 folding range provider API, vitest.

**Spec:** `docs/superpowers/specs/2026-12-18-editor-folding-design.md`

## Global Constraints

- Stage 1 only: no settings, no UI changes, no preview changes, no state persisted.
- The pure module must not import `monaco-editor` (it is unit-tested without it).
- Line numbers in `MdFoldRange` are 1-based and inclusive. The chevron renders on `start`; folding collapses lines `start+1..end`.
- Never emit a degenerate range (`end <= start`).
- Degenerate input must not crash: empty text, text with no foldable structure returns `[]`.
- Commit trailer on every commit: `Co-Authored-By: AI (OpenCode) <noreply@ai-generated> - CodeLLMMax`.

## Review Focus

Failure modes the task tests must pin:

1. **Heading at EOF with no following content** — no range may be emitted (`end <= start`). Test in Task 1.
2. **Unterminated code fence** — folds to the last line of the document, no crash. Test in Task 2.
3. **Heading lines inside a code fence** — must not produce heading ranges (fence content is not structure). Test in Task 2.
4. **CRLF line endings** — Windows-authored files must fold identically. Test in Task 1.
5. **Blank lines inside a list** — a blank line between list items must not break the enclosing list fold. Test in Task 3.

---

### Task 1: Heading fold ranges (pure module)

**Files:**
- Create: `src/lib/editor/markdownFold.ts`
- Test: `src/lib/editor/markdownFold.test.ts`

**Interfaces:**
- Produces (later tasks extend, Task 4 consumes):
  - `export interface MdFoldRange { start: number; end: number; kind: 'heading' | 'fence' | 'indent'; }`
  - `export function markdownFoldRanges(text: string): MdFoldRange[]`
- Heading semantics must match the preview's `src/lib/ui/fold.ts`: a heading's section runs until the next heading of same or higher level (or document end). An ATX heading matches `/^(#{1,6})(\s|$)/`; `#` with no following space is not a heading.

- [ ] **Step 1: Write the failing tests**

```ts
import { test, expect } from 'vitest';
import { markdownFoldRanges } from './markdownFold';

const doc = [
  '# A',        // 1
  'intro',      // 2
  '## A.1',     // 3
  'text',       // 4
  '## A.2',     // 5
  'text',       // 6
  '# B',        // 7
].join('\n');

test('heading folds nest by level', () => {
  const r = markdownFoldRanges(doc);
  expect(r).toContainEqual({ start: 1, end: 6, kind: 'heading' }); // # A through A.2's text
  expect(r).toContainEqual({ start: 3, end: 4, kind: 'heading' }); // ## A.1
  expect(r).toContainEqual({ start: 5, end: 6, kind: 'heading' }); // ## A.2
  expect(r).toHaveLength(3); // '# B' has nothing after it: no range
});

test('heading at EOF emits no range', () => {
  expect(markdownFoldRanges('# Lone')).toEqual([]);
  expect(markdownFoldRanges('')).toEqual([]);
});

test('CRLF text folds identically', () => {
  expect(markdownFoldRanges(doc.replace(/\n/g, '\r\n')))
    .toEqual(markdownFoldRanges(doc));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/editor/markdownFold.test.ts`
Expected: FAIL (module does not exist).

- [ ] **Step 3: Implement `markdownFoldRanges` in `src/lib/editor/markdownFold.ts`**

Split on `/\r?\n/`. Collect headings `{ line, level }` with a scan that (for now) ignores fences — Task 2 adds fence awareness to this same scan. For each heading `i`, find the first heading `j > i` with `level[j] <= level[i]`; `end = (line[j] ?? lineCount + 1) - 1`. Push only when `end > start`. Sort output by `start`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/editor/markdownFold.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/editor/markdownFold.ts src/lib/editor/markdownFold.test.ts
git commit -m "add markdownFoldRanges: heading fold ranges for the editor"
```

### Task 2: Code-fence fold ranges

**Files:**
- Modify: `src/lib/editor/markdownFold.ts`
- Test: `src/lib/editor/markdownFold.test.ts`

**Interfaces:**
- Consumes: Task 1's `MdFoldRange` / `markdownFoldRanges`.
- A fence line matches `/^\s*(`{3,}|~{3,})/` (leading whitespace stripped; a deliberately permissive call vs CommonMark's 3-space rule, so fences inside list items fold). A backtick fence's info string may not contain backticks (CommonMark; `` ```code``` `` is inline code, not a fence); a tilde fence's info string may contain anything. A closing fence is the first later line that is entirely a run of the same character, at least as long as the opening, with only whitespace after. Fence range: `{ start: openingLine, end: closingLine, kind: 'fence' }`; unterminated folds to the last line, unless the opening fence is the last line (no range).

- [ ] **Step 1: Write the failing tests**

```ts
test('fenced code block folds from opening to closing fence', () => {
  const doc = '```js\nlet a = 1;\nlet b = 2;\n```\nafter';
  expect(markdownFoldRanges(doc)).toEqual([{ start: 1, end: 4, kind: 'fence' }]);
});

test('tilde fences and trailing spaces close correctly', () => {
  const doc = '~~~\ncode\n~~~   \n';
  expect(markdownFoldRanges(doc)).toEqual([{ start: 1, end: 3, kind: 'fence' }]);
});

test('unterminated fence folds to end of document', () => {
  const doc = 'text\n```\ncode\nmore code';
  expect(markdownFoldRanges(doc)).toEqual([{ start: 2, end: 4, kind: 'fence' }]);
});

test('headings inside a fence are not structure', () => {
  const doc = '# Real\n```md\n# Fake\n```\ntail';
  const r = markdownFoldRanges(doc);
  expect(r).toContainEqual({ start: 1, end: 5, kind: 'heading' }); // section includes the fence
  expect(r).toContainEqual({ start: 2, end: 4, kind: 'fence' });
  expect(r.filter((x) => x.kind === 'heading')).toHaveLength(1);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/editor/markdownFold.test.ts`
Expected: new tests FAIL (no fence detection; the `# Fake` heading currently produces a range).

- [ ] **Step 3: Implement fence tracking in the heading scan**

One pass over the lines with a fence state (open char + length). Lines strictly inside a fence are skipped for heading detection and cannot open a fence. On the opening line push the fence range immediately if it will have `end > start` (resolve `end` when the fence closes or the scan ends).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/editor/markdownFold.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/editor/markdownFold.ts src/lib/editor/markdownFold.test.ts
git commit -m "add code-fence fold ranges and fence-aware heading scan"
```

### Task 3: List fold ranges

**Files:**
- Modify: `src/lib/editor/markdownFold.ts`
- Test: `src/lib/editor/markdownFold.test.ts`

**Interfaces:**
- Consumes: Task 1's `MdFoldRange` / `markdownFoldRanges`.
- Indent measure: length of leading whitespace, tab counted as 4. A list item matches `/^(\s*)([-*+]|\d+[.)])(\s|$)/`.
- Only list-item lines open `kind: 'indent'` ranges (chevrons appear on list items, matching the fallback behavior users have today; dedented paragraphs get none).

- [ ] **Step 1: Write the failing tests**

```ts
const list = [
  '- main',      // 1
  '  - sub',     // 2
  '  - sub',     // 3
  '- next main', // 4
].join('\n');

test('list item with sub-items folds the sub-items', () => {
  const r = markdownFoldRanges(list);
  expect(r).toEqual([{ start: 1, end: 3, kind: 'indent' }]); // '- next main' has no children
});

test('nested lists produce nested indent ranges', () => {
  const doc = '- a\n  - b\n    - c\n  - d\n';
  const r = markdownFoldRanges(doc).filter((x) => x.kind === 'indent');
  expect(r).toEqual([{ start: 1, end: 4, kind: 'indent' }, { start: 2, end: 3, kind: 'indent' }]);
});

test('blank lines inside a list do not break the fold', () => {
  const doc = '- a\n\n  - sub\n';
  expect(markdownFoldRanges(doc)).toContainEqual({ start: 1, end: 3, kind: 'indent' });
});

test('indented continuation lines do not open indent ranges themselves', () => {
  const doc = 'paragraph:\n    continuation, not a list\n';
  expect(markdownFoldRanges(doc)).toEqual([]);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/editor/markdownFold.test.ts`
Expected: new tests FAIL (no indent ranges).

- [ ] **Step 3: Implement the indent scan**

Second pass over the lines. Fence lines take part like ordinary lines, exactly as Monaco's fallback treated them (skipping them strips the chevron from list items containing an indented code block, and lets a top-level code block after a list be swallowed as list children). Stack of open `{ indent, start }` entries: a list-item line pushes an entry when the next non-blank line's indent is greater; any non-blank line whose indent is `<=` the top entry's indent pops it, closing at the previous non-blank line. Blank lines never pop. Entries open at end of text close at the last non-blank line. Push only `end > start`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/editor/markdownFold.test.ts`
Expected: PASS (11 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/editor/markdownFold.ts src/lib/editor/markdownFold.test.ts
git commit -m "add list fold ranges to preserve indentation chevrons"
```

### Task 4: Register the provider and verify the whole build

**Files:**
- Modify: `src/lib/editor/monacoSetup.ts`

**Interfaces:**
- Consumes: `markdownFoldRanges(text: string): MdFoldRange[]` from `src/lib/editor/markdownFold.ts`.

- [ ] **Step 1: Register the provider in `setupMonaco()`**

Next to the existing Monarch/completion registrations:

```ts
monaco.languages.registerFoldingRangeProvider('markdown', {
  provideFoldingRanges(model) {
    return markdownFoldRanges(model.getValue()).map((r) => ({ start: r.start, end: r.end }));
  },
});
```

The provider is registered once (inside `setupMonaco`'s `configured` guard) and reads the model, so it re-runs on every edit. The internal `kind` is dropped: Monaco's `FoldingRange.kind` is a different concept.

- [ ] **Step 2: Run the full verification suite**

Run: `npx vitest run 2>&1 | grep -E "Test Files|Tests "`
Expected: all test files pass (18 files, 100+ tests).
Run: `npm run check`
Expected: `svelte-check found 0 errors and 0 warnings`.

- [ ] **Step 3: Smoke-test in the running app**

Start `npm run dev` (background), launch `GDK_BACKEND=x11 ./src-tauri/target/debug/app --no-default-features` with a scratch file containing headings, a fenced block, and a nested list, and confirm via screenshot that chevrons render in the gutter on heading lines (OCR cannot read the glyphs; capture for the user to eyeball). Then stop the app, free port 5173 (kill the vite child PID; see `downbeat-dev-port-conflict` memory).

- [ ] **Step 4: Commit and push**

```bash
git add src/lib/editor/monacoSetup.ts
git commit -m "register markdown folding range provider with Monaco"
git push origin main
```
