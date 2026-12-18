# Markdown folding in the editor (staged) — design

## Intent

Fold markdown sections in the editor, then (in later stages) keep folds in
sync between editor and preview. The user's staging, which this design
follows:

1. Stage 1 (this change): heading folding in the editor, plus preserving the
   existing list folding.
2. Stage 2: folding in the editor also folds the preview.
3. Stage 3 (optional, only if wanted): folding in the preview also folds the
   editor.

## Approaches considered

- **Monaco folding range provider** (chosen): the standard API; gutter
   chevrons, fold/unfold keybindings, and collapse-all come for free.
- **Custom decorations that hide lines**: full control but reimplements
   gutter UI, keybindings, and nested-fold rendering for no gain.

A registered provider replaces Monaco's fallback indentation folding, so the
provider must emit list/indentation ranges itself or the current list
chevrons disappear.

## Stage 1

- New pure module `src/lib/editor/markdownFold.ts`:
  `markdownFoldRanges(text): FoldRange[]` where each range is
  `{ start, end, kind: 'heading' | 'fence' | 'indent' }`.
  - Heading sections: a `#{1,6}` heading folds through the line before the
    next heading of same or higher level; same section semantics as the
    preview's `src/lib/ui/fold.ts`.
  - Fenced code blocks: opening fence line through closing fence (or EOF).
  - Indentation ranges: reproduce Monaco's indentation strategy so list
    chevrons survive the provider switch.
  - `kind` exists so stage 2 can map only heading folds onto the preview;
    fence and indent folds stay editor-only.
- Register once in `monacoSetup.ts` via
  `monaco.languages.registerFoldingRangeProvider('markdown', ...)`.
- Tests for the pure module (`markdownFold.test.ts`); the provider itself is
  a thin adapter.
- No settings, no UI changes: folding appears in the gutter like any Monaco
  language.

## Stage 2 (prepared, not built yet)

- Read which heading ranges the editor has folded and merge them into
  `SplitView`'s existing `foldedLines`/`applyFolding` machinery, so the
  preview hides the same section.
- Monaco has no public folded-ranges API; candidate read paths: diff
  computed foldable ranges against `editor.getVisibleRanges()`, or the
  folding contribution. To be resolved when stage 2 starts.
- Verify why the preview's +/− markers (injected by `applyFolding`) are not
  visible on the user's machine; stage 2 depends on that path working.
- Heading-set parity gap to resolve before the editor→preview mapping lands
  (review finding, accepted for stage 1): the editor detects ATX headings
  only, while the preview folds every rendered `h1..h6` (full CommonMark via
  remark-parse). Setext headings (`Title` / `===`), blockquote headings, and
  up-to-3-space indented ATX headings therefore fold in the preview but get
  no editor chevron. Stage 1 is editor-only, so this is an under-fold, not a
  breakage; stage 2's line-for-line mapping needs the sets reconciled (either
  extend the editor scan or restrict the preview's heading collection).

## Stage 3 (optional)

- Preview +/− clicks run the editor's fold/unfold actions at the heading's
  line, keeping both panes consistent.

## Non-goals

- No paragraph-level folding: a chevron on every paragraph is noise, and the
  preview cannot represent it.
- No fold-state persistence across sessions.
