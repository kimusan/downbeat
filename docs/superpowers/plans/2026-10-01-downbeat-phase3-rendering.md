# Downbeat Phase 3 (Advanced Rendering) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the preview and editor with the reference app's advanced rendering: callouts, wikilinks, embeds, Mermaid diagrams, a floating table of contents with active-heading tracking, heading folding, Zen mode, content zoom, and an image lightbox; plus editor syntax coloring for the new constructs.

**Architecture:** The new markdown syntax (callouts, wikilinks, embeds) is handled by small remark plugins (mdast transforms) added to the existing pipeline in `src/lib/preview/pipeline.ts`; Mermaid is a rehype placeholder rendered client-side and lazy-loaded in `SplitView`. The pipeline already stamps every block with `data-line`, which powers scroll sync and is reused here for the TOC's active-heading tracking and for heading folding. App-level features (Zen, content zoom, TOC toggle) are small bits of state in `App.svelte` surfaced through the Toolbar and applied as CSS. Wikilink/embed click-to-navigate and the image lightbox are delegated click handlers on the preview element.

**Tech Stack:** Tauri 2 (Rust), Svelte 5 runes, Vite 8, Monaco 0.57, existing remark/rehype stack, `mermaid` (new), `@tauri-apps/plugin-store` (persist zoom).

## Global Constraints

- Project name is **Downbeat**. Never write the name of the benchmark app that inspired the design in code, docs, comments, commit messages, or UI copy.
- Conventional commits (`feat:`, `fix:`, `chore:`, `test:`, `docs:`, `refactor:`), subject line plus a 2-3 line body. **Never include a `Co-Authored-By:` trailer or any co-author trailer.**
- Svelte 5 runes mode only. New `.svelte` components use `$props<{...}>()`. Runes in plain TS need `.svelte.ts`.
- All new UI must work in both `light` and `dark` themes via the existing CSS variables in `src/app.css` (`--border`, `--toolbar-bg`, `--status-bg`, `--muted`); dark selectors are `:global(html[data-theme='dark']) .x` inside component `<style>` blocks. Callout colors get their own light/dark vars.
- Verify APIs against the on-disk `node_modules` / `src-tauri` sources before use (web search is broken in this environment).
- No `git add -A` or `git add .` (an untracked `.omc/` directory must never be committed). Always add explicit paths.
- The app must run under a headless WSL2 display: GUI behavior goes on a human-verify list; machine verification is `npm run check` (0 errors), `npm run test`, `npm run build`, `cargo check`, and the dev-server smoke.
- The preview pipeline runs `rehype-sanitize` (added in the security fix) with a schema that preserves `className`, `style`, and all `data-*` attributes. New features must keep their output within that schema (custom `data-*` is fine; do not introduce `href` protocols other than `#fragment`, `http`, `https`, `mailto`).
- Every new remark/rehype plugin is added to `renderMarkdown` in `pipeline.ts` and covered by at least one pipeline test asserting on the produced HTML.

## Interfaces (whole phase)

- `renderMarkdown(text, opts)` (`src/lib/preview/pipeline.ts`) — signature grows: `opts: { theme: PreviewTheme; resolveEmbed?: (target: string) => Promise<string | null>; expandEmbeds?: boolean }`. `resolveEmbed` reads a file's markdown given a relative target, or returns null if not found. When absent, embeds render as "not found" placeholders. `expandEmbeds` (default `true`) controls whether THIS call expands its own `![[...]]` placeholders; the nested renders that `resolveEmbed` triggers pass `expandEmbeds: false` so they leave raw placeholders for the single top-level `expandEmbeds` recursion to own (this is what bounds recursion and enforces the cycle/depth guard exactly once).
- New pure helpers (unit-tested, no DOM):
  - `expandEmbeds(html: string, resolve: (t: string) => Promise<string | null>, depth: number): Promise<string>` (`src/lib/preview/embed.ts`)
  - `resolveTargetPath(basePath: string | null, target: string): string` (`src/lib/preview/paths.ts`) — resolves a wikilink/embed target against the current document's directory, adding a `.md` extension if missing.
  - `foldRanges(headings: { line: number; level: number }[], folded: number[]): FoldRange[]` plus `isHiddenLine(line: number, ranges: FoldRange[]): boolean` (`src/lib/ui/fold.ts`) — `foldRanges` returns the source-line span `[start, end)` for each folded heading's section (up to, not including, the next same-or-higher heading); `isHiddenLine` is true for any block line strictly inside a span. The span form (not a flat set of lines) is what lets the caller hide CONTENT blocks, not just sub-headings.
- New components:
  - `src/lib/ui/Toc.svelte` — floating table of contents. Props: `{ items: { line: number; text: string; level: number }[]; activeLine: number | null; onSelect: (line: number) => void }`.
  - `src/lib/ui/Lightbox.svelte` — full-screen image overlay. Props: `{ src: string; onClose: () => void }`.
- `App.svelte` state grows: `zen: boolean` ($state, default false), `contentZoom: number` ($state, default 1, range 0.8–1.6, persisted), `showToc: boolean` ($state, default false). These are surfaced to `Toolbar` (new buttons) and applied to the DOM (`html[data-zen]`, `--content-zoom`, TOC visibility).
- New Toolbar props: `onZen: () => void`, `onZoomIn: () => void`, `onZoomOut: () => void`, `onResetZoom: () => void`, `onToggleToc: () => void`, `zen: boolean`, `showToc: boolean`, `zoomPct: number`.
- New SplitView props: `onOpenTarget: (target: string) => void` (wikilink/embed navigation), `showToc: boolean`, `onTocSelect: (line: number) => void`, `contentZoom: number`, `onZoomBy: (delta: number) => void`, `resolveEmbed: (target: string) => Promise<string | null>`. (TOC items + active line are computed inside SplitView from the preview DOM; `onTocSelect` scrolls.)

## File map

- Create `src/lib/preview/callouts.ts` (remark plugin) + extend `pipeline.ts` (Task 1)
- Create `src/lib/ui/Lightbox.svelte`, modify `SplitView.svelte` (Task 2)
- Modify `src/App.svelte`, `Toolbar.svelte`, `app.css` (Task 3: Zen)
- Modify `src/App.svelte`, `Toolbar.svelte`, `app.css`, `SplitView.svelte`, `src/lib/theme/store.ts` (Task 4: content zoom)
- Create `src/lib/ui/Toc.svelte`, modify `SplitView.svelte`, `Toolbar.svelte`, `App.svelte` (Task 5: TOC)
- Create `src/lib/preview/wikilinks.ts` (remark plugin), `src/lib/preview/paths.ts`, modify `pipeline.ts`, `SplitView.svelte`, `App.svelte` (Task 6: wikilinks)
- Create `src/lib/preview/mermaid.ts` (rehype plugin), modify `pipeline.ts`, `shiki.ts`, `SplitView.svelte`, `package.json` (Task 7: Mermaid)
- Create `src/lib/preview/embed.ts` (helper), `embed.test.ts`, `remarkEmbed.ts`, modify `pipeline.ts`, `SplitView.svelte`, `App.svelte` (Task 8: embeds)
- Create `src/lib/ui/fold.ts` + `fold.test.ts`, modify `SplitView.svelte` (Task 9: heading folding)
- Modify `src/lib/editor/monacoSetup.ts` (Task 10: editor grammar — final, may be deferred if destabilizing)
- Modify `samples/markdown-syntax.md` (add a callout, a wikilink, an embed, a mermaid block, so the reference doc exercises the phase)

---

### Task 1: Callouts

**Files:**
- Create: `src/lib/preview/callouts.ts`
- Modify: `src/lib/preview/pipeline.ts`
- Modify: `src/lib/preview/pipeline.test.ts`
- Modify: `src/app.css`
- Modify: `src/lib/preview/preview.css`

**Interfaces:**
- Consumes: existing `unified`/`Plugin`/`visit` (from `unist-util-visit`) and mdast types.
- Produces: a remark plugin `calloutsPlugin` that turns a blockquote whose first line is `[!TYPE]` (TYPE in NOTE, TIP, IMPORTANT, WARNING, CAUTION) into a styled callout: it strips the marker and sets `data.hProperties.className` to `['callout', 'callout-<type>']` so `remark-rehype` emits `class="callout callout-note"` on the `<blockquote>`.

- [ ] **Step 1: Write the failing test**

Add to `src/lib/preview/pipeline.test.ts`:
```ts
  it('renders callouts from a blockquote with a type marker', async () => {
    const html = await renderMarkdown('> [!NOTE]\n> hello world', { theme: 'light' });
    expect(html).toMatch(/<blockquote[^>]*class="[^"]*callout callout-note[^"]*"/);
    expect(html).toContain('hello world');
    expect(html).not.toContain('[!NOTE]');
  });

  it('leaves a plain blockquote alone', async () => {
    const html = await renderMarkdown('> just a quote', { theme: 'light' });
    expect(html).not.toContain('callout');
    expect(html).toContain('just a quote');
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/preview/pipeline.test.ts`
Expected: FAIL (no `callout` class emitted).

- [ ] **Step 3: Write the plugin**

Create `src/lib/preview/callouts.ts`:
```ts
import type { Plugin } from 'unified';
import type { Root } from 'mdast';
import { visit } from 'unist-util-visit';

const TYPES = ['NOTE', 'TIP', 'IMPORTANT', 'WARNING', 'CAUTION'];
const MARKER = new RegExp(`^\\[!(${TYPES.join('|')})\\]`, 'i');

// A blockquote whose first paragraph is exactly `[!TYPE]` becomes a callout:
// the marker is stripped and the blockquote is tagged so CSS can style it.
export const calloutsPlugin: Plugin<[], Root, Root> = () => {
  return (tree: Root): void => {
    visit(tree, 'blockquote', (node) => {
      const first = node.children[0];
      if (!first || first.type !== 'paragraph') return;
      const text = first.children[0];
      if (!text || text.type !== 'text') return;
      const match = MARKER.exec(text.value.trim());
      if (!match) return;
      const type = match[1].toLowerCase();
      text.value = text.value.slice(text.value.indexOf(']') + 1).trimStart();
      if (text.value === '') (first.children as unknown[]).splice(0, 1);
      node.data = node.data ?? {};
      const data = node.data as { hProperties?: Record<string, unknown> };
      data.hProperties = { ...(data.hProperties ?? {}), className: ['callout', `callout-${type}`] };
    });
  };
};
```

- [ ] **Step 4: Wire the plugin and add CSS**

In `src/lib/preview/pipeline.ts`, add the import and insert it after `remarkFootnote` (before `remarkRehype`):
```ts
import { calloutsPlugin } from './callouts';
```
```ts
    .use(footnote)
    .use(calloutsPlugin)
    .use(remarkRehype, { allowDangerousHtml: true })
```

Append to `src/app.css`:
```css
/* Callouts (Phase 3). Colors differ per type and per theme. */
:root {
  --callout-note: #0969da;   --callout-note-bg: #ddf4ff;
  --callout-tip:  #1a7f37;   --callout-tip-bg: #dafbe1;
  --callout-important: #8250df; --callout-important-bg: #fbefff;
  --callout-warning: #9a6700; --callout-warning-bg: #fff8c5;
  --callout-caution: #cf222e; --callout-caution-bg: #ffebe9;
}
html[data-theme='dark'] {
  --callout-note: #79c0ff;   --callout-note-bg: #0c2d6b33;
  --callout-tip:  #56d364;   --callout-tip-bg: #0f432433;
  --callout-important: #ab7df8; --callout-important-bg: #3c1d7133;
  --callout-warning: #e3b341; --callout-warning-bg: #41240f33;
  --callout-caution: #ff7b72; --callout-caution-bg: #67060c33;
}
```
And add the callout element styling to `src/lib/preview/preview.css` (the real preview stylesheet, reached by SplitView via the `preview-bridge.css` `@import`; place it right after the existing `.preview blockquote { ... }` rule at line ~50):
```css
.preview blockquote.callout {
  border: 1px solid var(--border, #d0d7de);
  border-left: 4px solid var(--callout-note, #0969da);
  background: var(--callout-note-bg, #ddf4ff);
  border-radius: 6px;
  padding: 8px 14px;
  margin: 0 0 16px;
}
.preview blockquote.callout-note { border-left-color: var(--callout-note); background: var(--callout-note-bg); }
.preview blockquote.callout-tip { border-left-color: var(--callout-tip); background: var(--callout-tip-bg); }
.preview blockquote.callout-important { border-left-color: var(--callout-important); background: var(--callout-important-bg); }
.preview blockquote.callout-warning { border-left-color: var(--callout-warning); background: var(--callout-warning-bg); }
.preview blockquote.callout-caution { border-left-color: var(--callout-caution); background: var(--callout-caution-bg); }
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/lib/preview/pipeline.test.ts`
Expected: PASS (both new tests and all existing ones).

- [ ] **Step 6: Commit**

```bash
git add src/lib/preview/callouts.ts src/lib/preview/pipeline.ts src/lib/preview/pipeline.test.ts src/app.css src/lib/preview/preview.css
git commit -m "feat: render callout blockquotes

A blockquote whose first line is [!NOTE]/[!TIP]/[!IMPORTANT]/[!WARNING]/
[!CAUTION] is now styled as a colored callout, matching the reference
app. A remark plugin strips the marker and tags the blockquote; light and
dark callout colors are added to the theme."
```

---

### Task 2: Image lightbox

**Files:**
- Create: `src/lib/ui/Lightbox.svelte`
- Modify: `src/lib/ui/SplitView.svelte`

**Interfaces:**
- Consumes: the preview DOM (images rendered by the pipeline).
- Produces: clicking any `<img>` in the preview opens a full-screen overlay showing that image; clicking the overlay or pressing Escape closes it.

- [ ] **Step 1: Create the Lightbox component**

Create `src/lib/ui/Lightbox.svelte`:
```svelte
<script lang="ts">
  import { onMount } from 'svelte';
  let { src, onClose } = $props<{ src: string; onClose: () => void }>();

  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') onClose();
  }
  onMount(() => {
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });
</script>

<button type="button" class="overlay" onclick={onClose} aria-label="Close image">
  <img class="img" src={src} alt="enlarged" />
</button>

<style>
  .overlay {
    position: fixed; inset: 0; z-index: 100;
    background: rgba(0, 0, 0, 0.85);
    display: flex; align-items: center; justify-content: center;
    cursor: zoom-out; padding: 24px;
    border: 0;
  }
  .img { max-width: 100%; max-height: 100%; object-fit: contain; }
</style>
```

The overlay is a native `<button>` (not a `role="dialog"` div): a div with `onclick` triggers `a11y_click_events_have_key_events`, and a `role="dialog"` div triggers `a11y_interactive_supports_focus`. A native button is an interactive element for both rules (so neither fires) and is natively focusable, so Tab + Enter/Space also close it alongside the document-level Escape listener. `border: 0` drops the default button chrome so the backdrop looks identical to the div version.

- [ ] **Step 2: Wire the click handler in SplitView**

In `src/lib/ui/SplitView.svelte`:
- Add `import Lightbox from './Lightbox.svelte';`
- Add `let lightboxSrc = $state<string | null>(null);`
- Add a delegated click handler on the preview element:
```ts
  function onPreviewClick(e: MouseEvent) {
    const el = (e.target as HTMLElement | null)?.closest?.('img');
    if (el && el instanceof HTMLImageElement && el.src) lightboxSrc = el.src;
  }
```
  In the existing `$effect` that does `previewEl.addEventListener('scroll', ...)`, also add `previewEl.addEventListener('click', onPreviewClick);` and remove it in cleanup.
- Mount the overlay inside `.container` (a sibling of the preview pane, so it is within the component):
```svelte
  {#if lightboxSrc}
    <Lightbox src={lightboxSrc} onClose={() => (lightboxSrc = null)} />
  {/if}
```
Because the preview HTML is set via `{@html previewHtml}`, images are recreated each render; the delegated handler on the stable `.preview` element is what makes clicks work without re-binding per image.

- [ ] **Step 3: Run check and test**

Run: `npm run check && npm run test`
Expected: check 0 errors 0 warnings (the project bar is a clean 0/0, not just exit 0); tests pass. (Click-to-zoom is human-verify.)

- [ ] **Step 4: Commit**

```bash
git add src/lib/ui/Lightbox.svelte src/lib/ui/SplitView.svelte
git commit -m "feat: click a preview image to open it in a lightbox

Images in the preview open in a full-screen overlay on click; the overlay
closes on click or Escape. A delegated click handler on the preview element
avoids re-binding per image across re-renders."
```

---

### Task 3: Zen mode

**Files:**
- Modify: `src/App.svelte`
- Modify: `src/lib/ui/Toolbar.svelte`
- Modify: `src/app.css`

**Interfaces:**
- Consumes: existing App state.
- Produces: a `zen` boolean that, when true, hides the toolbar, tab bar, and status bar so only the content pane is visible. Toggled by a Toolbar button and by pressing Escape.

- [ ] **Step 1: Add zen state and toggle in App**

In `src/App.svelte`:
- Add `let zen = $state(false);`
- Add `function toggleZen() { zen = !zen; }`
- In the existing `onKeyDown` handler, add Escape handling at the top:
```ts
    if (e.key === 'Escape' && zen) { zen = false; return; }
```
- Pass `zen={zen}` and `onZen={toggleZen}` to `<Toolbar>`.
- Set the attribute on `document.documentElement` via an effect:
```ts
  $effect(() => {
    void zen;
    document.documentElement.dataset.zen = zen ? 'true' : 'false';
  });
```

- [ ] **Step 2: Add the Zen button to Toolbar**

In `src/lib/ui/Toolbar.svelte`:
- Add props `zen: boolean` and `onZen: () => void`.
- Add a button near the theme toggle:
```svelte
  <button class:active={zen} onclick={onZen} title="Zen mode (Esc to exit)">zen</button>
```
- Add a generic `button.active { background: var(--border, #d0d7de); }` rule (`.modes button.active` already exists; this covers the new zen/toc buttons).

- [ ] **Step 3: Hide chrome in CSS**

Append to `src/app.css`:
```css
/* Zen mode hides all chrome except the content. */
html[data-zen='true'] #app > :is(.toolbar, .error-bar) { display: none; }
html[data-zen='true'] .tabbar { display: none; }
html[data-zen='true'] .status { display: none; }
```
Verify these class names exist on the components before finalizing (Toolbar root is `.toolbar`, TabBar root `.tabbar`, StatusBar root is `.status` — NOT `.statusbar`).

- [ ] **Step 4: Run check and test**

Run: `npm run check && npm run test`
Expected: check 0 errors; tests pass. (Visual hide is human-verify.)

- [ ] **Step 5: Commit**

```bash
git add src/App.svelte src/lib/ui/Toolbar.svelte src/app.css
git commit -m "feat: zen mode hides the chrome

A toolbar toggle (and Escape) enters zen mode, which hides the toolbar,
tab bar, and status bar so only the content pane remains, matching the
reference app's focus mode."
```

---

### Task 4: Content zoom and typography

**Files:**
- Modify: `src/App.svelte`
- Modify: `src/lib/ui/Toolbar.svelte`
- Modify: `src/lib/ui/SplitView.svelte`
- Modify: `src/lib/theme/store.ts`
- Modify: `src/lib/preview/preview.css`

**Interfaces:**
- Consumes: the existing settings store (`src/lib/theme/store.ts` currently persists `theme`).
- Produces: a `contentZoom` number (0.8–1.6, step 0.1) that scales the preview font and the Monaco editor; persisted in the settings store; adjustable by Toolbar +/- buttons and Ctrl+scroll over the preview.

- [ ] **Step 1: Extend the settings store**

`src/lib/theme/store.ts` currently persists `theme` with a module-level `const KEY = 'theme'` and a lazy `store()` helper (loads `settings.json`, `autoSave: true`). Add a second key constant `const ZOOM_KEY = 'zoom'` (the existing `KEY` must stay `'theme'`) and these two functions, mirroring `loadTheme`/`saveTheme` exactly:
```ts
export async function loadZoom(): Promise<number | null> {
  const s = await store();
  const value = await s.get<number | null>(ZOOM_KEY);
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export async function saveZoom(z: number): Promise<void> {
  const s = await store();
  await s.set(ZOOM_KEY, z);
}
```

- [ ] **Step 2: Add zoom state and handlers in App**

In `src/App.svelte`:
- Import `loadZoom, saveZoom` from `./lib/theme/store`.
- Add `let contentZoom = $state(1);`
- Load it once (mirror the theme-load effect):
```ts
  $effect(() => {
    let active = true;
    void loadZoom().then((z) => { if (active && z) contentZoom = z; });
    return () => { active = false; };
  });
```
- Add:
```ts
  // Base editor font size + line height (mirrors EDITOR_OPTIONS in monacoSetup.ts).
  // Monaco 0.57 has no `zoom` option (only a global setZoomLevel with integer
  // steps), so content zoom scales the editor by multiplying its fontSize and
  // lineHeight, which ARE updatable via updateOptions.
  const BASE_FONT_SIZE = 14;
  const BASE_LINE_HEIGHT = 22;

  // setZoom only mutates state + persists; a reactive effect below applies the
  // scale to the active editor. That keeps the editor correct after a tab
  // switch / editor adoption, not just on the zoom action.
  function setZoom(z: number) {
    contentZoom = Math.min(1.6, Math.max(0.8, Math.round(z * 10) / 10));
    void saveZoom(contentZoom);
  }

  $effect(() => {
    void contentZoom;
    const ed = store.active?.editor;
    if (!ed) return;
    ed.updateOptions({
      fontSize: Math.round(BASE_FONT_SIZE * contentZoom * 10) / 10,
      lineHeight: Math.round(BASE_LINE_HEIGHT * contentZoom * 10) / 10,
    });
  });
```
- Pass `onZoomIn={() => setZoom(contentZoom + 0.1)}`, `onZoomOut={() => setZoom(contentZoom - 0.1)}`, `onResetZoom={() => setZoom(1)}`, `zoomPct={Math.round(contentZoom * 100)}` to Toolbar.

- [ ] **Step 3: Apply the preview font scale and Ctrl+scroll**

In `src/lib/ui/SplitView.svelte`:
- Add props `contentZoom: number` and `onZoomBy: (delta: number) => void`.
- Apply the scale via a CSS variable on the preview element:
```svelte
    style={`--content-zoom: ${contentZoom}`}
```
  (on the `.preview` element; the existing `style` binding for ratio is on the editor pane, so this is a new attribute on the preview pane).
- Add a Ctrl+scroll zoom handler on the preview element (in the same `$effect` as the scroll listener), and remove it in cleanup:
```ts
  function onPreviewWheel(e: WheelEvent) {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    onZoomBy(e.deltaY < 0 ? 0.1 : -0.1);
  }
```
Apply the scale in `src/lib/preview/preview.css`. Its base rule currently sets a fixed size:
```css
.preview {
  font-size: 16px;
  line-height: 1.6;
  /* ...other base preview declarations... */
}
```
Replace the fixed `font-size: 16px;` in that `.preview` rule with:
```css
  font-size: calc(16px * var(--content-zoom, 1));
```
(Keep `line-height: 1.6;` and every other declaration in that rule unchanged.) Do NOT add the rule to app.css: preview.css is loaded after app.css in the bundle, so an identical-specificity `.preview` rule in app.css would be overridden by this one and the preview would never scale.
In `src/App.svelte`, pass `onZoomBy={(d) => setZoom(contentZoom + d)}` to `<SplitView>`.

- [ ] **Step 4: Add the zoom buttons to Toolbar**

Add props `zoomPct: number`, `onZoomIn: () => void`, `onZoomOut: () => void`, `onResetZoom: () => void`. Add near the theme toggle:
```svelte
  <button onclick={onZoomOut} title="Zoom out" disabled={zoomPct <= 80}>-</button>
  <button class="zoom" title="Reset zoom" onclick={onResetZoom}>{zoomPct}%</button>
  <button onclick={onZoomIn} title="Zoom in" disabled={zoomPct >= 160}>+</button>
```

- [ ] **Step 5: Run check and test**

Run: `npm run check && npm run test`
Expected: check 0 errors; tests pass. (Visual zoom + Ctrl+scroll is human-verify.)

- [ ] **Step 6: Commit**

```bash
git add src/App.svelte src/lib/ui/Toolbar.svelte src/lib/ui/SplitView.svelte src/lib/theme/store.ts src/lib/preview/preview.css
git commit -m "feat: content zoom for preview and editor

A zoom control (toolbar +/- and Ctrl+scroll over the preview) scales both
the preview font and the Monaco editor between 80% and 160%, persisted in
the settings store so it survives relaunch."
```

---

### Task 5: Floating table of contents

**Files:**
- Create: `src/lib/ui/Toc.svelte`
- Modify: `src/lib/ui/SplitView.svelte`
- Modify: `src/lib/ui/Toolbar.svelte`
- Modify: `src/App.svelte`

**Interfaces:**
- Consumes: the `data-line`-stamped headings in the preview; the existing scroll math (`lineAtOffset`, `topForLine`).
- Produces: a `showToc` toggle; a floating panel listing the document's headings; clicking one scrolls the preview to it; the active heading (the one at the top of the preview) is highlighted as the user scrolls.

- [ ] **Step 1: Create the Toc component**

Create `src/lib/ui/Toc.svelte`:
```svelte
<script lang="ts">
  let { items, activeLine, onSelect } = $props<{
    items: { line: number; text: string; level: number }[];
    activeLine: number | null;
    onSelect: (line: number) => void;
  }>();
</script>

{#if items.length > 0}
  <nav class="toc" role="navigation" aria-label="Table of contents">
    <div class="toc-title">Contents</div>
    {#each items as item}
      <button
        class="item"
        style="padding-left: {8 + (item.level - 1) * 12}px"
        class:active={item.line === activeLine}
        onclick={() => onSelect(item.line)}
      >{item.text}</button>
    {/each}
  </nav>
{/if}

<style>
  .toc {
    position: absolute; top: 12px; right: 12px; z-index: 10;
    width: 220px; max-height: calc(100% - 24px); overflow-y: auto;
    background: var(--toolbar-bg, #f6f8fa);
    border: 1px solid var(--border, #d0d7de); border-radius: 8px;
    padding: 6px; font-size: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.12);
  }
  :global(html[data-theme='dark']) .toc { background: #161b22; }
  .toc-title { font-weight: 600; padding: 4px 8px; color: var(--muted, #656d76); }
  .item { display: block; width: 100%; text-align: left; border: none; background: transparent;
    padding: 3px 8px; cursor: pointer; border-radius: 4px; color: inherit; }
  .item:hover { background: var(--border, #d0d7de); }
  .item.active { font-weight: 600; }
</style>
```

- [ ] **Step 2: Compute TOC items and active line in SplitView**

In `src/lib/ui/SplitView.svelte`:
- Add `import Toc from './Toc.svelte';`
- Add props `showToc: boolean` and `onTocSelect: (line: number) => void`.
- Add state `let tocItems = $state<{ line: number; text: string; level: number }[]>([]);` and `let activeLine = $state<number | null>(null);`
- Compute the items whenever the preview re-renders (extend the `$effect` that calls `refreshStamps()`, after `refreshStamps()`):
```ts
    tocItems = [];
    previewEl.querySelectorAll<HTMLElement>('h1,h2,h3,h4,h5,h6').forEach((h) => {
      const line = Number(h.dataset.line);
      if (Number.isFinite(line)) tocItems.push({ line, text: h.textContent?.trim() ?? '', level: Number(h.tagName[1]) });
    });
```
- Track the active line on scroll. Add a helper:
```ts
  function headingAtOrBefore(line: number): number | null {
    const at = tocItems.reduce((acc, h) => (h.line <= line ? h.line : acc), 0);
    return at || null;
  }
```
  Call `activeLine = headingAtOrBefore(line)` in both `syncPreviewToEditor` (using the computed `line`) and `syncEditorToPreview` (using `editorLineAtTop()`).
- Scroll-to on select:
```ts
  function scrollToTocLine(line: number) {
    if (!previewEl) return;
    refreshStamps();
    previewProgrammatic = true;
    previewEl.scrollTop = clampScrollTop(previewEl, topForLine(byLine, line));
    setTimeout(() => { previewProgrammatic = false; }, GUARD_MS);
  }
```
- Render the TOC pinned over the preview. Make `.container` `position: relative` and place the `<Toc>` as the last child of `.container` (a sibling of the two panes), so it stays fixed in the viewport while the preview content scrolls beneath:
```svelte
<div class="container">
  ... editor pane ...
  ... preview pane (with {@html previewHtml}) ...
  {#if showToc && previewVisible}
    <Toc {items}={tocItems} {activeLine} onSelect={scrollToTocLine} />
  {/if}
</div>
```
  Update `.container { ... position: relative; }` in the component `<style>`.

- [ ] **Step 3: Add the TOC toggle to Toolbar and App**

- Toolbar: add props `showToc: boolean`, `onToggleToc: () => void`; add `<button class:active={showToc} onclick={onToggleToc} title="Table of contents">toc</button>`.
- App: add `let showToc = $state(false);` and pass `showToc={showToc}` and `onToggleToc={() => (showToc = !showToc)}` to Toolbar, and `showToc={showToc}` plus `onTocSelect` (a no-op is fine since SplitView scrolls internally; pass `onTocSelect={() => {}}` if not used by App) to `<SplitView>`.

- [ ] **Step 4: Run check and test**

Run: `npm run check && npm run test`
Expected: check 0 errors; tests pass. (TOC visibility, click-to-scroll, active highlight are human-verify.)

- [ ] **Step 5: Commit**

```bash
git add src/lib/ui/Toc.svelte src/lib/ui/SplitView.svelte src/lib/ui/Toolbar.svelte src/App.svelte
git commit -m "feat: floating table of contents with active tracking

A toolbar toggle opens a floating TOC of the document's headings. Clicking
an entry scrolls the preview to it, and the entry for the heading at the
top of the preview is highlighted as you scroll, reusing the data-line
stamps already computed for scroll sync."
```

---

### Task 6: Wikilinks

**Files:**
- Create: `src/lib/preview/wikilinks.ts`
- Create: `src/lib/preview/paths.ts`
- Modify: `src/lib/preview/pipeline.ts`
- Modify: `src/lib/preview/pipeline.test.ts`
- Modify: `src/lib/ui/SplitView.svelte`
- Modify: `src/App.svelte`

**Interfaces:**
- Consumes: `App.openPath` (opens a path as a tab).
- Produces: `[[Target]]` and `[[Target|Alias]]` render as links carrying `data-wikilink="Target"`; clicking one opens the target file (resolved relative to the current document's directory) as a tab. `resolveTargetPath` (new, in `paths.ts`) is shared with embeds.

- [ ] **Step 1: Write the failing test**

Add to `src/lib/preview/pipeline.test.ts`:
```ts
  it('renders wikilinks with a data-wikilink attribute', async () => {
    const html = await renderMarkdown('see [[guide/intro]] and [[other|the other]]', { theme: 'light' });
    expect(html).toContain('data-wikilink="guide/intro"');
    expect(html).toContain('data-wikilink="other"');
    expect(html).toContain('the other');
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/preview/pipeline.test.ts`
Expected: FAIL.

- [ ] **Step 3: Write the plugin and the path helper**

Create `src/lib/preview/paths.ts`:
```ts
// Resolve a wikilink/embed target against the current document's directory,
// adding a .md extension when the target has none.
export function resolveTargetPath(basePath: string | null, target: string): string {
  const t = target.trim();
  const withExt = /\.(md|markdown)$/i.test(t) ? t : `${t}.md`;
  if (!basePath) return withExt;
  const dir = basePath.replace(/[^\\/]+$/, ''); // strip the file name
  return `${dir}${withExt}`;
}
```

Create `src/lib/preview/wikilinks.ts`:
```ts
import type { Plugin } from 'unified';
import type { Root, Text, Link, Content } from 'mdast';
import { visit, SKIP } from 'unist-util-visit';

const WIKILINK = /\[\[([^\[\]]+?)\]\]/g;

// Splits text nodes on [[Target]] / [[Target|Alias]] into link nodes whose
// url is a safe fragment and whose data-wikilink carries the raw target. The
// preview intercepts clicks on [data-wikilink] and opens the file.
export const wikilinksPlugin: Plugin<[], Root, Root> = () => {
  return (tree: Root): void => {
    visit(tree, 'text', (node: Text, index, parent) => {
      if (index === undefined || !parent) return;
      const value = node.value;
      if (!value.includes('[[')) return;
      WIKILINK.lastIndex = 0;
      const pieces: Content[] = [];
      let last = 0;
      let m: RegExpExecArray | null;
      while ((m = WIKILINK.exec(value)) !== null) {
        if (m.index > last) pieces.push({ type: 'text', value: value.slice(last, m.index) });
        const raw = m[1];
        const bar = raw.indexOf('|');
        const target = (bar >= 0 ? raw.slice(0, bar) : raw).trim();
        const alias = (bar >= 0 ? raw.slice(bar + 1) : raw).trim();
        const link: Link = {
          type: 'link',
          url: '#db-wikilink',
          title: null,
          children: [{ type: 'text', value: alias || target }],
        };
        link.data = { hProperties: { 'data-wikilink': target } };
        pieces.push(link);
        last = m.index + m[0].length;
      }
      if (last < value.length) pieces.push({ type: 'text', value: value.slice(last) });
      (parent.children as Content[]).splice(index, 1, ...pieces);
      return SKIP;
    });
  };
};
```

- [ ] **Step 4: Wire the plugin**

In `src/lib/preview/pipeline.ts`, import and add it after `calloutsPlugin` (before `remarkRehype`):
```ts
import { wikilinksPlugin } from './wikilinks';
```
```ts
    .use(calloutsPlugin)
    .use(wikilinksPlugin)
    .use(remarkRehype, { allowDangerousHtml: true })
```

- [ ] **Step 5: Intercept clicks and resolve the target**

In `src/lib/ui/SplitView.svelte`:
- Add prop `onOpenTarget: (target: string) => void`.
- Extend `onPreviewClick` (added in Task 2) to handle wikilinks before the image check:
```ts
  function onPreviewClick(e: MouseEvent) {
    const a = (e.target as HTMLElement | null)?.closest?.('a[data-wikilink]');
    if (a instanceof HTMLAnchorElement) {
      e.preventDefault();
      const target = a.dataset.wikilink;
      if (target) onOpenTarget(target);
      return;
    }
    const el = (e.target as HTMLElement | null)?.closest?.('img');
    if (el && el instanceof HTMLImageElement && el.src) lightboxSrc = el.src;
  }
```

In `src/App.svelte`, import `resolveTargetPath` from `./lib/preview/paths`, add:
```ts
  function openTarget(target: string) {
    const base = store.active?.path ?? null;
    const resolved = resolveTargetPath(base, target);
    void openPath(resolved);
  }
```
and pass `onOpenTarget={openTarget}` to `<SplitView>`.

- [ ] **Step 6: Run check and test**

Run: `npm run check && npm run test`
Expected: check 0 errors; tests pass. (Click-to-open navigation is human-verify.)

- [ ] **Step 7: Commit**

```bash
git add src/lib/preview/wikilinks.ts src/lib/preview/paths.ts src/lib/preview/pipeline.ts src/lib/preview/pipeline.test.ts src/lib/ui/SplitView.svelte src/App.svelte
git commit -m "feat: wikilinks resolve to real files

[[Target]] and [[Target|Alias]] render as links that open the referenced
file (resolved relative to the current document) when clicked in the
preview. A remark plugin emits the links; a shared path resolver is added
for reuse by embeds."
```

---

### Task 7: Mermaid diagrams

**Files:**
- Create: `src/lib/preview/mermaid.ts`
- Modify: `src/lib/preview/pipeline.ts`
- Modify: `src/lib/preview/shiki.ts`
- Modify: `src/lib/preview/pipeline.test.ts`
- Modify: `src/lib/ui/SplitView.svelte`
- Modify: `src/lib/preview/preview.css`
- Modify: `package.json`

**Interfaces:**
- Consumes: `mermaid` (new dependency), the preview DOM.
- Produces: a fenced ` ```mermaid ` block renders as a diagram. The pipeline emits a `<div class="mermaid">` placeholder holding the source; `SplitView` lazy-loads mermaid and renders those nodes after each preview update.

- [ ] **Step 1: Install mermaid**

Run: `npm install mermaid`

- [ ] **Step 2: Write the failing test**

Add to `src/lib/preview/pipeline.test.ts`:
```ts
  it('emits a mermaid placeholder for mermaid code fences', async () => {
    const html = await renderMarkdown('```mermaid\ngraph TD; A-->B;\n```', { theme: 'light' });
    expect(html).toMatch(/<div[^>]*class="[^"]*mermaid[^"]*"/);
    expect(html).toContain('graph TD');
  });
```

- [ ] **Step 3: Write the rehype placeholder plugin and skip it in shiki**

Create `src/lib/preview/mermaid.ts`:
```ts
import type { Plugin } from 'unified';
import type { Root, Element, Text } from 'hast';
import { visit, SKIP } from 'unist-util-visit';

// Turns a <pre><code class="language-mermaid"> into a <div class="mermaid">
// holding the raw source as escaped text. SplitView lazy-renders the SVG
// client-side; keeping the source in the placeholder is what it renders.
export const mermaidPlugin: Plugin<[], Root, Root> = () => {
  return (tree: Root): void => {
    visit(tree, 'element', (node: Element, index, parent) => {
      if (node.tagName !== 'pre' || !parent || typeof index !== 'number') return;
      const code = node.children.find(
        (c): c is Element => c.type === 'element' && c.tagName === 'code',
      );
      const cls = (code?.properties?.className ?? []) as string[];
      if (!cls.includes('language-mermaid')) return;
      const div: Element = {
        type: 'element',
        tagName: 'div',
        properties: { className: ['mermaid'] },
        children: [{ type: 'text', value: collectText(code) } as Text],
      };
      const pos = (node as Element & { position?: unknown }).position;
      if (pos) (div as Element & { position?: unknown }).position = pos;
      (parent.children as unknown[]).splice(index, 1, div);
      return SKIP;
    });
  };
};

function collectText(el: Element | undefined): string {
  if (!el) return '';
  let out = '';
  for (const c of el.children) {
    if (c.type === 'text') out += c.value;
    else if (c.type === 'element') out += collectText(c);
  }
  return out;
}
```

In `src/lib/preview/shiki.ts`, change the skip guard so mermaid fences are not consumed as shiki code:
```ts
        if (codeClasses.includes('language-math') || codeClasses.includes('language-mermaid')) return;
```

- [ ] **Step 4: Wire the plugin (before rehypeSanitize)**

In `src/lib/preview/pipeline.ts`, import and insert it after `rehypeRaw` and before `rehypeSanitize` (it operates on hast; placing it before sanitize lets the `class="mermaid"` and text node pass the schema, which allows `className` and text):
```ts
import { mermaidPlugin } from './mermaid';
```
```ts
    .use(rehypeRaw)
    .use(mermaidPlugin)
    .use(rehypeSanitize, sanitizeSchema)
```

- [ ] **Step 5: Lazy-render in SplitView**

In `src/lib/ui/SplitView.svelte`, add an effect that runs after `previewHtml` changes and renders any `.mermaid` nodes, lazy-loading mermaid so it does not slow startup:
```ts
  let mermaidModule: Promise<{ default: typeof import('mermaid') }> | null = null;
  $effect(() => {
    void previewHtml;
    void theme;
    if (!previewVisible) return;
    const nodes = previewEl?.querySelectorAll('.mermaid');
    if (!nodes || nodes.length === 0) return;
    if (!mermaidModule) mermaidModule = import('mermaid');
    void mermaidModule.then(({ default: mermaid }) => {
      mermaid.initialize({ startOnLoad: false, theme: theme === 'dark' ? 'dark' : 'default' });
      return mermaid.run({ nodes: Array.from(nodes) });
    }).catch(() => { /* leave the source text visible on error */ });
  });
```
Add a style for `.mermaid` to `src/lib/preview/preview.css`:
```css
.preview .mermaid { text-align: center; overflow-x: auto; margin: 12px 0; }
.preview .mermaid svg { max-width: 100%; height: auto; }
```

- [ ] **Step 6: Run check, test, and build**

Run: `npm run check && npm run test && npm run build`
Expected: check 0 errors; tests pass; build succeeds (mermaid is lazy-loaded, so it is a separate chunk, not in the initial bundle). (Actual diagram rendering is human-verify.)

- [ ] **Step 7: Commit**

```bash
git add src/lib/preview/mermaid.ts src/lib/preview/shiki.ts src/lib/preview/pipeline.ts src/lib/preview/pipeline.test.ts src/lib/ui/SplitView.svelte src/lib/preview/preview.css package.json package-lock.json
git commit -m "feat: render mermaid diagrams in the preview

Fenced mermaid blocks become diagrams. The pipeline emits a placeholder
holding the source; the preview lazy-loads mermaid and renders the SVGs
after each update so the diagram library does not slow startup."
```

---

### Task 8: Embeds

**Files:**
- Create: `src/lib/preview/embed.ts`
- Create: `src/lib/preview/embed.test.ts`
- Create: `src/lib/preview/remarkEmbed.ts`
- Modify: `src/lib/preview/pipeline.ts`
- Modify: `src/lib/preview/pipeline.test.ts`
- Modify: `src/lib/ui/SplitView.svelte`
- Modify: `src/lib/preview/preview.css`
- Modify: `src/App.svelte`

**Interfaces:**
- Consumes: `readFile` (from `./doc`), `resolveTargetPath` (from `./paths`, Task 6), `renderMarkdown` itself (recursion).
- Produces: `![[Target]]` renders the referenced file's markdown inline (depth-limited to 3, cycle-guarded). `renderMarkdown` gains an optional `resolveEmbed` in its opts. A pure `expandEmbeds(html, resolve, depth)` helper is unit-tested.

- [ ] **Step 1: Write the failing helper test**

Create `src/lib/preview/embed.test.ts`:
```ts
import { test, expect } from 'vitest';
import { expandEmbeds } from './embed';

const placeholder = (t: string) => `<div class="embed-placeholder" data-embed="${t}"></div>`;

test('expandEmbeds replaces placeholders with resolved content', async () => {
  const resolve = async (t: string) => (t === 'a' ? '<p>embedded a</p>' : null);
  const out = await expandEmbeds(placeholder('a'), resolve, 3);
  expect(out).toContain('<div class="embed">');
  expect(out).toContain('embedded a');
  expect(out).not.toContain('embed-placeholder');
});

test('expandEmbeds renders not-found for unresolved targets', async () => {
  const out = await expandEmbeds(placeholder('missing'), async () => null, 3);
  expect(out).toContain('embed-not-found');
});

test('expandEmbeds stops at the depth limit', async () => {
  const resolve = async (t: string) => placeholder(t); // infinite self-embedding
  const out = await expandEmbeds(placeholder('a'), resolve, 2);
  expect(out).toContain('embed-depth');
});
```

- [ ] **Step 2: Write the helper**

Create `src/lib/preview/embed.ts`:
```ts
// Expands ![[Target]] placeholders in rendered HTML by resolving each target
// to its markdown (via the caller-supplied resolver, which returns the
// rendered HTML of the file) and splicing it inline. Depth-limited and
// cycle-guarded so a file embedding itself (or a cycle) terminates.
export async function expandEmbeds(
  html: string,
  resolve: (target: string) => Promise<string | null>,
  depth: number,
): Promise<string> {
  return expand(html, resolve, depth, new Set());
}

async function expand(
  html: string,
  resolve: (target: string) => Promise<string | null>,
  depth: number,
  chain: Set<string>,
): Promise<string> {
  const re = /<div class="embed-placeholder" data-embed="([^"]+)"><\/div>/g;
  let m: RegExpExecArray | null;
  const replacements: { index: number; end: number; value: string }[] = [];
  while ((m = re.exec(html)) !== null) {
    const target = m[1];
    const start = m.index;
    const end = m.index + m[0].length;
    let value: string;
    if (depth <= 0 || chain.has(target)) {
      value = `<div class="embed embed-depth">depth limit</div>`;
    } else {
      // Recurse into the resolved (unexpanded) HTML so nested embeds expand
      // under the same guard. `chain` is the current ancestor path, copied on
      // each descent, so a true cycle (A->B->A) is caught WITHOUT
      // false-positiving a sibling re-embed (A embeds B and C, and B also
      // embeds C: C expands in both). depth decreases so a long non-cyclic
      // chain still terminates.
      const nextChain = new Set(chain);
      nextChain.add(target);
      const resolved = await resolve(target);
      if (resolved === null) {
        value = `<div class="embed embed-not-found">embed not found: ${escapeHtml(target)}</div>`;
      } else {
        const inner = await expand(resolved, resolve, depth - 1, nextChain);
        value = `<div class="embed">${inner}</div>`;
      }
    }
    replacements.push({ index: start, end, value });
  }
  if (replacements.length === 0) return html;
  let out = '';
  let last = 0;
  for (const r of replacements) {
    out += html.slice(last, r.index) + r.value;
    last = r.end;
  }
  out += html.slice(last);
  return out;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
```

- [ ] **Step 3: Write the remark placeholder plugin**

Create `src/lib/preview/remarkEmbed.ts`:
```ts
import type { Plugin } from 'unified';
import type { Root, Content } from 'mdast';
import { visit, SKIP } from 'unist-util-visit';

const EMBED = /!\[\[([^\[\]]+?)\]\]/g;

// Turns ![[Target]] into a raw-html <div class="embed-placeholder"
// data-embed="Target"> so the post-pipeline expandEmbeds step can replace it
// with the file's content.
export const remarkEmbedPlugin: Plugin<[], Root, Root> = () => {
  return (tree: Root): void => {
    visit(tree, 'text', (node, index, parent) => {
      if (index === undefined || !parent) return;
      const value = node.value;
      if (!value.includes('![[')) return;
      EMBED.lastIndex = 0;
      const pieces: Content[] = [];
      let last = 0;
      let m: RegExpExecArray | null;
      while ((m = EMBED.exec(value)) !== null) {
        if (m.index > last) pieces.push({ type: 'text', value: value.slice(last, m.index) });
        const target = m[1].trim();
        pieces.push({
          type: 'html',
          value: `<div class="embed-placeholder" data-embed="${target.replace(/"/g, '&quot;')}"></div>`,
        });
        last = m.index + m[0].length;
      }
      if (last < value.length) pieces.push({ type: 'text', value: value.slice(last) });
      (parent.children as Content[]).splice(index, 1, ...pieces);
      return SKIP;
    });
  };
};
```

- [ ] **Step 4: Wire the plugin and the expand step in renderMarkdown**

In `src/lib/preview/pipeline.ts`:
- Import `remarkEmbedPlugin` and `expandEmbeds`.
- Grow the opts type (the `expandEmbeds` flag is what makes nested renders
  leave raw placeholders instead of starting a second, unguarded expansion):
```ts
export async function renderMarkdown(
  text: string,
  opts: {
    theme: PreviewTheme;
    resolveEmbed?: (target: string) => Promise<string | null>;
    expandEmbeds?: boolean;
  },
): Promise<string> {
```
- Add `.use(remarkEmbedPlugin)` BEFORE `wikilinksPlugin` (both before `remarkRehype`). Order matters: `![[a]]` contains `[[a]]`, so if wikilinks ran first its `/\[\[([^\[\]]+?)\]\]/` would match the inner `[[a]]` and consume it into a link, leaving the `!` dangling and no `embed-placeholder` to expand. Embeds must claim the `![[...]]` match first. (Forced by the Task 8 `embed-not-found` pipeline test; the plan originally said "after wikilinksPlugin", which the test disproved.)
- After `const result = await processor.process(text);` and before returning, expand embeds (only if this call is allowed to expand and there are placeholders; nested renders pass `expandEmbeds: false` so they return raw placeholders for the top-level recursion to resolve):
```ts
  let html = String(result);
  if (opts.expandEmbeds !== false && html.includes('embed-placeholder')) {
    const resolve = (t: string) =>
      opts.resolveEmbed ? opts.resolveEmbed(t) : Promise.resolve<string | null>(null);
    html = await expandEmbeds(html, resolve, 3);
  }
  return html;
```

- [ ] **Step 5: Thread resolveEmbed through SplitView and App**

In `src/lib/ui/SplitView.svelte`:
- Add prop `resolveEmbed: (target: string) => Promise<string | null>`.
- Change the render effect to `const html = await renderMarkdown(model.content, { theme, resolveEmbed });`.

In `src/App.svelte`, import `renderMarkdown` from `./lib/preview/pipeline` and `resolveTargetPath` from `./lib/preview/paths` (already imported in Task 6), and add:
```ts
  async function resolveEmbed(target: string): Promise<string | null> {
    const base = store.active?.path ?? null;
    const resolved = resolveTargetPath(base, target);
    try {
      const content = await readFile(resolved);
      // Do NOT pass resolveEmbed here. This nested render must leave raw
      // embed placeholders in its HTML; the single top-level expandEmbeds
      // recursion (which owns the shared ancestor chain and depth budget)
      // resolves them. Passing resolveEmbed would start a fresh unbounded
      // recursion on any self- or cross-embedding file.
      return await renderMarkdown(content, { theme, expandEmbeds: false });
    } catch {
      return null;
    }
  }
```
Pass `resolveEmbed={resolveEmbed}` to `<SplitView>`. (`readFile` and `theme` are already in App scope.)

- [ ] **Step 6: Add embed CSS and a pipeline test**

Append to `src/lib/preview/preview.css`:
```css
.preview .embed { border-left: 3px solid var(--muted, #656d76); margin: 8px 0; padding: 4px 12px; }
.preview .embed-not-found, .preview .embed-depth { color: var(--muted, #656d76); font-style: italic; }
```
Add to `src/lib/preview/pipeline.test.ts`:
```ts
  it('renders an embed not-found note when no resolver is provided', async () => {
    const html = await renderMarkdown('before\n\n![[a]]\n\nafter', { theme: 'light' });
    expect(html).toContain('embed-not-found');
  });
```

- [ ] **Step 7: Run check, test, and build**

Run: `npm run check && npm run test && npm run build`
Expected: check 0 errors; tests pass (including the 3 helper tests); build succeeds. (Inline embed rendering of a real file is human-verify.)

- [ ] **Step 8: Commit**

```bash
git add src/lib/preview/embed.ts src/lib/preview/embed.test.ts src/lib/preview/remarkEmbed.ts src/lib/preview/pipeline.ts src/lib/preview/pipeline.test.ts src/lib/ui/SplitView.svelte src/lib/preview/preview.css src/App.svelte
git commit -m "feat: embed other files inline

![[Target]] renders the referenced file's markdown inline, resolved
relative to the current document, depth-limited and cycle-guarded so a
self-embedding file terminates. Missing files render a not-found note. A
pure expandEmbeds helper is unit-tested."
```

---

### Task 9: Heading folding

**Files:**
- Create: `src/lib/ui/fold.ts`
- Create: `src/lib/ui/fold.test.ts`
- Modify: `src/lib/ui/SplitView.svelte`
- Modify: `src/lib/preview/preview.css`

**Interfaces:**
- Consumes: the `data-line`-stamped headings in the preview; `refreshStamps`.
- Produces: a per-heading fold toggle. Clicking the fold control on a heading collapses the section beneath it (up to the next heading of the same or higher level). The pure `foldRanges` helper is unit-tested; applying the hidden set to the DOM and re-stamping for scroll sync is done in SplitView.

- [ ] **Step 1: Write the failing test**

Create `src/lib/ui/fold.test.ts`:
```ts
import { test, expect } from 'vitest';
import { foldRanges, isHiddenLine } from './fold';

const headings = [
  { line: 1, level: 1 },  // A
  { line: 3, level: 2 },  //   A.1
  { line: 5, level: 2 },  //   A.2
  { line: 7, level: 1 },  // B
];
// Simulated content lines between the headings.
const contentLines = [2, 4, 6];

test('folding a level-1 heading hides the whole section until the next level-1', () => {
  const ranges = foldRanges(headings, [1]);
  expect(ranges).toEqual([{ start: 1, end: 7 }]);
  // sub-headings and content in the section are hidden
  expect(isHiddenLine(3, ranges)).toBe(true);
  expect(isHiddenLine(5, ranges)).toBe(true);
  expect(isHiddenLine(2, ranges)).toBe(true);
  expect(isHiddenLine(6, ranges)).toBe(true);
  // the folded heading itself and the next same-or-higher heading are NOT
  expect(isHiddenLine(1, ranges)).toBe(false);
  expect(isHiddenLine(7, ranges)).toBe(false);
});

test('folding a level-2 heading hides only its own subsection', () => {
  const ranges = foldRanges(headings, [3]);
  expect(ranges).toEqual([{ start: 3, end: 5 }]);
  // content under A.1 is hidden
  expect(isHiddenLine(4, ranges)).toBe(true);
  // the SIBLING A.2 (same level) is the boundary, NOT hidden -- this is the
  // case the old flat-set helper got wrong by treating a sibling as a cycle.
  expect(isHiddenLine(5, ranges)).toBe(false);
  expect(isHiddenLine(1, ranges)).toBe(false);
  expect(isHiddenLine(7, ranges)).toBe(false);
});

test('folding a leaf heading folds an open-ended span (no sibling to stop at)', () => {
  const hs = [{ line: 1, level: 1 }, { line: 3, level: 2 }];
  const ranges = foldRanges(hs, [3]); // fold the leaf
  expect(ranges).toEqual([{ start: 3, end: Infinity }]);
  expect(isHiddenLine(1, ranges)).toBe(false);
  expect(isHiddenLine(3, ranges)).toBe(false);
  // content after the leaf IS in its (open) section
  expect(isHiddenLine(4, ranges)).toBe(true);
});

test('no folded headings hides nothing', () => {
  const ranges = foldRanges(headings, []);
  expect(ranges).toEqual([]);
  for (const l of [...headings.map((h) => h.line), ...contentLines]) {
    expect(isHiddenLine(l, ranges)).toBe(false);
  }
});
```

- [ ] **Step 2: Write the helper**

Create `src/lib/ui/fold.ts`:
```ts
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
```
Run: `npx vitest run src/lib/ui/fold.test.ts` → should PASS (the red/green is about getting the boundary right).

- [ ] **Step 3: Apply folding in SplitView**

In `src/lib/ui/SplitView.svelte`:
- Import `foldRanges, isHiddenLine, type FoldHeading` from `./fold`.
- Add state (at the top of the `<script>`, with the other state):
```ts
  let foldedLines = $state<Set<number>>(new Set());
  // Lines currently hidden by folding. Plain (non-$state) let: it is a cache
  // for refreshStamps, recomputed by applyFolding, not observed by Svelte.
  let hiddenLines: Set<number> = new Set();
  let lastFoldedContent = '';
  // The previewHtml the TOC was last computed from. Plain let. applyFolding()
  // reads the $state foldedLines, so the render effect depends on it and
  // re-runs on every fold toggle; without a guard that re-run would re-read
  // heading textContent AFTER the +/− markers are injected and pollute every
  // TOC entry with a glyph prefix. Recomputing the TOC only when previewHtml
  // actually changed keeps the text marker-free.
  let lastTocHtml = '';
```
- **Update `refreshStamps()` to skip folded blocks.** A folded block is `display:none` and has no meaningful `offsetTop`; stamping it corrupts the scroll-sync map. Add one guard line to the existing collection loop:
```ts
      if (!Number.isFinite(line)) return;
      if (hiddenLines.has(line)) return;   // folded: no valid offset
      raw.push({ line, top: el.offsetTop });
```
- In the render `$effect` (the one that starts `void previewHtml; refreshStamps(); tocItems = [];`), reset fold state when the *document* changes (folds are per-document; a theme re-render keeps the same `model.content` and must not clear the user's folds), then call `applyFolding()` at the very end of that effect. Guard the TOC recompute behind `lastTocHtml`: `applyFolding()` reads the `$state` `foldedLines`, so the effect depends on it and re-runs on every fold toggle, and the TOC block reads each heading's `textContent` *after* `applyFolding()` has injected the `+`/`−` marker. Recomputing the TOC only when `previewHtml` actually changed keeps the text marker-free:
```ts
    if (model.content !== lastFoldedContent) {
      foldedLines = new Set();
      hiddenLines = new Set();
      lastFoldedContent = model.content;
    }
    refreshStamps();
    if (!previewEl) return;
    if (previewHtml !== lastTocHtml) {
      lastTocHtml = previewHtml;
      tocItems = [];
      previewEl.querySelectorAll<HTMLElement>('h1,h2,h3,h4,h5,h6').forEach((h) => {
        const line = Number(h.dataset.line);
        if (Number.isFinite(line)) tocItems.push({ line, text: h.textContent?.trim() ?? '', level: Number(h.tagName[1]) });
      });
    }
    applyFolding();
```
- Add `applyFolding()`. It recomputes the hidden set from the fold ranges, applies `display` to every stamped block, (re)injects the fold markers on every heading, and re-stamps so scroll sync follows the new layout:
```ts
  function applyFolding() {
    if (!previewEl) return;
    const heads: FoldHeading[] = [];
    previewEl.querySelectorAll<HTMLElement>('h1,h2,h3,h4,h5,h6').forEach((h) => {
      const line = Number(h.dataset.line);
      if (Number.isFinite(line)) heads.push({ line, level: Number(h.tagName[1]) });
    });
    const ranges = foldRanges(heads, [...foldedLines]);
    hiddenLines = new Set();
    previewEl.querySelectorAll<HTMLElement>('[data-line]').forEach((el) => {
      const line = Number(el.dataset.line);
      if (!Number.isFinite(line)) return;
      const hidden = isHiddenLine(line, ranges);
      if (hidden) hiddenLines.add(line);
      el.style.display = hidden ? 'none' : '';
    });
    previewEl.querySelectorAll<HTMLElement>('.fold-marker').forEach((mk) => mk.remove());
    heads.forEach((h) => {
      const el = previewEl!.querySelector<HTMLElement>(`h[data-line="${h.line}"]`);
      if (!el) return;
      const folded = foldedLines.has(h.line);
      const mk = document.createElement('span');
      mk.className = 'fold-marker';
      mk.textContent = folded ? '+' : '−';
      mk.onclick = () => {
        const next = new Set(foldedLines);
        if (next.has(h.line)) next.delete(h.line); else next.add(h.line);
        // Writing the $state foldedLines is enough: the render effect
        // depends on it (via applyFolding's read) and re-runs, applying the
        // new hidden set and re-stamping. Do NOT call applyFolding() here,
        // which would double-apply each toggle.
        foldedLines = next;
      };
      el.prepend(mk);
    });
    refreshStamps();
  }
```
  Note: `previewEl!` inside the `heads.forEach` callback is required under strict TS because the `if (!previewEl) return;` guard at the top of the function does not narrow the closure.

- [ ] **Step 4: Add fold-marker CSS**

Append to `src/lib/preview/preview.css` (use the file's established `--preview-muted` variable, defined on `.preview` and its dark override, not the generic `--muted`):
```css
.preview .fold-marker {
  display: inline-block; width: 18px; margin-right: 6px;
  color: var(--preview-muted); user-select: none;
  border: 1px solid var(--border, #d0d7de); border-radius: 3px;
  text-align: center; font-size: 11px; line-height: 14px; cursor: pointer;
}
```

- [ ] **Step 5: Run check, test, and build**

Run: `npm run check && npm run test && npm run build`
Expected: check 0 errors; fold tests pass; build succeeds. (Actual folding + scroll-sync-after-fold is human-verify.)

- [ ] **Step 6: Commit**

```bash
git add src/lib/ui/fold.ts src/lib/ui/fold.test.ts src/lib/ui/SplitView.svelte src/lib/preview/preview.css
git commit -m "feat: fold sections by heading

Each preview heading gets a fold marker; toggling it hides the whole
section beneath it (every block up to the next same-or-higher-level
heading, content included) and re-stamps the scroll-sync lines so
navigation stays aligned. The hidden blocks are computed by pure,
unit-tested foldRanges/isHiddenLine helpers."
```

---

### Task 10: Editor syntax coloring for the new constructs (final; may be deferred)

**Files:**
- Modify: `src/lib/editor/monacoSetup.ts`

**Interfaces:**
- Consumes: Monaco's markdown language (a Monarch grammar).
- Produces: the editor colors `[[wikilinks]]`, `![[embeds]]`, and `[!TYPE]` callout markers in addition to the built-in markdown tokens.

> **Note to the implementer and reviewer:** this task touches the editor's language definition, which is shared by every document. It is the one Phase 3 item that can destabilize the existing editor if the token rules are wrong. Approach it carefully: EXTEND the built-in markdown Monarch grammar (inspect `node_modules/monaco-editor/esm/vs/basic-languages/markdown/markdownMonarch.js`), do not replace it. If extending proves to break existing markdown coloring (headings, bold, code) or theming, STOP and report DONE_WITH_CONCERNS or NEEDS_CONTEXT rather than shipping a broken editor — the feature is polish and can be deferred. Do not ship a regression to the editor.

- [ ] **Step 1: Inspect the built-in markdown grammar**

Read `node_modules/monaco-editor/esm/vs/basic-languages/markdown/markdownMonarch.js` (or the equivalent on disk) to see the tokenizer shape so the extension merges rather than replaces. Record what you find in the report.

- [ ] **Step 2: Add a monarch token extension**

In `src/lib/editor/monacoSetup.ts`, inside `setupMonaco` (after the worker is set), use `monaco.languages.setMonarchTokensProvider('markdown', {...})` to provide a grammar that is the built-in markdown grammar plus extra rules for the three new constructs (a token for `[[...]]`, `![[...]]`, and `[!TYPE]`). Because Monaco's markdown is registered from its own monarch file, the safest extension is to read the existing `getMonarchTokensProvider`/definition if exposed, otherwise define a minimal grammar that at least colors the new constructs. Prefer not to break the base grammar; if you cannot cleanly extend it, report the limitation.

- [ ] **Step 3: Run check and build; human-verify note**

Run: `npm run check && npm run build`. Editor coloring is human-verify (headless cannot confirm Monaco token rendering). If the editor's existing markdown coloring is affected, do not commit — report the concern.

- [ ] **Step 4: Commit (only if no regression)**

```bash
git add src/lib/editor/monacoSetup.ts
git commit -m "feat: color wikilinks, embeds, and callouts in the editor

Extend the editor's markdown grammar so [[wikilinks]], ![[embeds]], and
[!TYPE] callout markers are colored, in addition to the built-in markdown
tokens."
```

---

### Task 11: Extend the reference doc

**Files:**
- Modify: `samples/markdown-syntax.md`

**Interfaces:**
- Produces: the reference sample exercises a callout, a wikilink, an embed, and a mermaid block so the whole phase is demonstrable in one file.

- [ ] **Step 1: Append a Phase 3 section**

Append to `samples/markdown-syntax.md`:
```md

## Phase 3

> [!NOTE]
> This is a callout. The marker above makes this blockquote a styled note.

See [[markdown-syntax]] for a wikilink to this file (it opens as a tab on click).

```mermaid
graph TD
  A[Start] --> B{Decision}
  B -->|yes| C[Done]
  B -->|no| A
```

![[markdown-syntax]]
```
(The self-embed demonstrates the cycle/depth guard: it renders one level then stops. If a second sample file exists in `samples/`, reference it instead for a cleaner demo.)

- [ ] **Step 2: Run check, test, and build**

Run: `npm run check && npm run test && npm run build`
Expected: all pass.

- [ ] **Step 3: Commit**

```bash
git add samples/markdown-syntax.md
git commit -m "docs: exercise the Phase 3 features in the reference sample

Add a callout, a wikilink, a mermaid diagram, and a self-embed to the
reference document so the advanced rendering features can be demonstrated
in a single file."
```

---

## Spec coverage (Phase 3)

- Callouts: Task 1.
- Image lightbox: Task 2.
- Zen mode: Task 3.
- Content zoom and typography: Task 4.
- Floating TOC with active heading tracking: Task 5.
- Wikilinks (render + click-to-open): Task 6.
- Mermaid: Task 7.
- Embeds: Task 8.
- Heading folding: Task 9.
- Editor syntax coloring for the new constructs: Task 10 (may be deferred if it destabilizes the editor).

## Human-verify list (real display, after `npm run tauri dev`)

1. Open `samples/markdown-syntax.md`; the callout renders with the correct color (light and dark).
2. A `[[wikilink]]` is colored in the editor and, when clicked in the preview, opens the target file as a tab.
3. An `![[embed]]` renders the referenced file's content inline; a self-embed stops at the depth limit.
4. A mermaid block renders as a diagram (light and dark).
5. Toggle the TOC; it lists the headings; clicking one scrolls to it; the active heading highlights as you scroll.
6. Click a heading's fold marker; its section collapses and scroll sync stays aligned; expand again.
7. Enter zen mode (toolbar or Esc); the chrome hides and only the content remains; Esc exits.
8. Zoom in/out (toolbar and Ctrl+scroll); the preview and editor scale together and it persists across relaunch.
9. Click a preview image; it opens in the lightbox; click or Esc closes it.
10. The editor colors `[[wikilinks]]`, `![[embeds]]`, and `[!TYPE]` markers (if Task 10 landed).
