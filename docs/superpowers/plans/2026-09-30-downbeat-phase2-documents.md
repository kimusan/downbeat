# Downbeat Phase 2 (Documents) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the single-document shell into a documents manager: tabs, a home view with recent files, multi-window with tab ownership, session restore, file watching, drag and drop open, image paste, and unsaved-changes guards.

**Architecture:** A `TabsStore` (a `.svelte.ts` runes module per window) owns the tab list; each tab is a `TabModel` instance holding its own Monaco `IStandaloneCodeEditor` and its own `view`. `SplitView` becomes stateless: it receives the active tab's model, adopts the model's editor element into its pane, and renders the model's content. App-level state (recent files, session, window registry) is persisted to a second plugin-store file `session.json`. New windows are real Tauri windows that load the same SPA with a `?win=<label>&files=...` startup argument; the first window is the coordinator that owns the window registry, syncs it across windows via events, and restores the full session on launch. All Markdown processing stays in the frontend; Rust gains only a few commands (`watch_file`, `unwatch_file`, `write_file_bytes`).

**Tech Stack:** Tauri 2 (Rust), Svelte 5 runes, Vite 8, Monaco 0.57, tauri-plugin-store 2.5, tauri-plugin-dialog 2.8, `notify` 8 (Rust), `@tauri-apps/api` 2.12 (transitive).

## Global Constraints

- Project name is **Downbeat**. Never write the name of the benchmark app that inspired the design (see design spec) in code, docs, comments, commit messages, or UI copy.
- Conventional commits (`feat:`, `fix:`, `chore:`, `test:`, `docs:`, `refactor:`), subject line plus a 2-3 line body. **Never include a `Co-Authored-By:` trailer or any co-author trailer.**
- Svelte 5 runes mode only. New `.svelte` components use `$props<{...}>()` (no `export let` in runes-mode files). Runes in plain TS need a `.svelte.ts` extension (the Vite Svelte plugin compiles it by default; verified `DEFAULT_SVELTE_MODULE_INFIX = ['.svelte.']` in `@sveltejs/vite-plugin-svelte`).
- All new UI must work in both `light` and `dark` themes via the existing CSS variables in `src/app.css` (`--border`, `--toolbar-bg`, `--status-bg`, `--muted`), with dark selectors written as `:global(html[data-theme='dark']) .x` inside component `<style>` blocks.
- Verify APIs against the on-disk `node_modules` / `src-tauri` sources before use (web search is broken in this environment). Anything in this plan that touches a dependency API must be checked the same way after install.
- No `git add -A` or `git add .` (an untracked `.omc/` directory must never be committed). Always add explicit paths.
- The app must run under a headless WSL2 display: GUI behavior goes on a human-verify list, machine verification is `npm run check` (0 errors), `npm run test`, `npm run build`, `cargo check`, and the dev-server smoke.
- The unsaved-changes guard uses the native dialog `ask()` from `@tauri-apps/plugin-dialog` (returns `Promise<boolean>`).
- File watching: one watcher per open file path, created in Rust with `notify` 8, emitting `file-changed` events via `app.emit(...)` (broadcast to all webviews); each window's listener ignores paths it does not have open.
- Session and settings persistence uses tauri-plugin-store. Settings stay in `settings.json` (theme key, from Phase 1). Session goes to `session.json`.

## Interfaces (whole phase)

- `TabModel` (Task 2, `src/lib/tabs/TabModel.svelte.ts`):
  - `constructor(opts: { path?: string; content?: string })`
  - `path: string | null`
  - `content: string` (runes state; Monaco drives it, external sets it)
  - `view: 'split' | 'editor' | 'preview'` (runes state, default `'split'`)
  - `ratio: number` (runes state, default `0.5`; the editor pane's fraction of the split width)
  - `savedContent: string` (runes state)
  - `dirty: boolean` (derived: `content !== savedContent`)
  - `editor: monaco.editor.IStandaloneCodeEditor | null`
  - `editorEl: HTMLDivElement | null` (runes state, bound to a host div by SplitView)
  - `cursor: { line: number; col: number }` (runes state)
  - `isExternal: boolean` (runes state; true when the doc changed on disk under a dirty tab)
  - `viewState: monaco.editor.ICodeEditorViewState | null` (plain field; saved on detach, restored on re-adopt so each tab keeps its scroll and selection)
  - `ensureEditor(): void` (lazy `createEditor` into `this.editorEl`, idempotent, restores `viewState` if present)
  - `setContent(v: string): void` (external set; no-op if equal; never overwrites a dirty buffer, sets `isExternal` instead)
  - `getCursor(): { line: number; col: number }`
  - `detach(): void` (save `viewState` from the live editor, dispose the editor)
  - `dispose(): void` (calls `detach()`)
- `TabsStore` (Task 2, `src/lib/tabs/TabsStore.svelte.ts`):
  - `constructor(deps: { readFile: (p: string) => Promise<string> })`
  - `tabs: TabModel[]` (runes state array)
  - `active: TabModel | null` (runes state)
  - `dirty: boolean` (derived: any tab dirty)
  - `open(path: string): Promise<TabModel>` (activate existing tab or create; reads content)
  - `newUntitled(): TabModel`
  - `close(tab: TabModel): Promise<boolean>` (removes and disposes; the dirty guard is the caller's job)
  - `setActive(tab: TabModel): void`
  - `anyDirty(): boolean`
  - `snapshot(): TabInfo[]` (plain data: path, view, ratio, active, cursor, isExternal)
  - `load(paths: string[], opts?: { active?: string }): Promise<void>` (startup/restore)
  - `dispose(): void`
- `session.json` shape (Tasks 1, 5, 6): `{ recent: { path: string; mtime: number }[] (newest first, max 12), windows: Record<label, { tabs: { path: string; view: 'split'|'editor'|'preview'; ratio: number }[]; active?: string }> }`
- Rust events/commands: `file-changed` payload `{ path: string }` (broadcast via `app.emit`); commands `watch_file(path)`, `unwatch_file(path)`, `write_file_bytes(path, data: Vec<u8>)`.
- Startup query: `?win=<label>` (this window's label; absent or `main` means coordinator) and `&files=<comma-joined paths>` (tabs to open on start; used by "open in new window" and session restore).
- Window registry event names: `db-windows-changed` (coordinator broadcasts the full `windows` map), `db-windows-ack` (new window reports `{ label, tabs, active }` to the coordinator, where `tabs` is the per-tab `{ path, view, ratio }` list).

## File map

- Create `src/lib/tabs/session.ts` + `session.test.ts` (Task 1)
- Create `src/lib/tabs/TabModel.svelte.ts`, `TabsStore.svelte.ts`, `tabs.test.ts` (Task 2)
- Create `src/lib/ui/HomeView.svelte` (Task 3)
- Create `src/lib/ui/TabBar.svelte` (Task 4)
- Create `src/lib/tabs/windows.ts` (Task 6)
- Create `src/lib/ui/ImagePaste.svelte` (Task 8)
- Modify `src/lib/ui/SplitView.svelte` (Task 2: model adoption)
- Modify `src/App.svelte` (Tasks 2, 3, 4, 5, 6, 7, 8)
- Modify `src/lib/ui/Toolbar.svelte` (Task 4: mode segment per tab, New/Window buttons)
- Modify `src/lib/doc.ts` (Task 8: `writeImage`)
- Modify `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs` (Tasks 7, 8: watcher, write_file_bytes)
- Modify `src-tauri/capabilities/default.json` (Task 6: ACL permissions)
- Modify `samples/markdown-syntax.md` (Task 8: add an image reference)

---

### Task 1: Session store plumbing

**Files:**
- Create: `src/lib/tabs/session.ts`
- Create: `src/lib/tabs/session.test.ts`

**Interfaces:**
- Consumes: `@tauri-apps/plugin-store` (already installed).
- Produces: `loadSession(): Promise<Session>`, `saveSession(s: Session): Promise<void>`, `pruneRecent(entries, max?)`, `addRecent(session, path, mtime?)`, `sessionDefaults()`, and types `Session`, `RecentEntry`, `WindowEntry` (used by Tasks 3, 5, 6).

- [ ] **Step 1: Write the failing test**

Create `src/lib/tabs/session.test.ts`:

```ts
import { test, expect } from 'vitest';
import { pruneRecent, sessionDefaults, addRecent, type RecentEntry } from './session';

test('pruneRecent caps at 12, dedupes by path keeping the first (newest) occurrence', () => {
  const entries: RecentEntry[] = [
    { path: 'a.md', mtime: 3 },
    { path: 'b.md', mtime: 2 },
    { path: 'a.md', mtime: 1 },
  ];
  const out = pruneRecent(entries, 12);
  expect(out).toEqual([{ path: 'a.md', mtime: 3 }, { path: 'b.md', mtime: 2 }]);
});

test('pruneRecent truncates to max keeping the front', () => {
  const entries: RecentEntry[] = [
    { path: 'a.md', mtime: 3 },
    { path: 'b.md', mtime: 2 },
    { path: 'c.md', mtime: 1 },
  ];
  expect(pruneRecent(entries, 2)).toEqual([
    { path: 'a.md', mtime: 3 },
    { path: 'b.md', mtime: 2 },
  ]);
});

test('sessionDefaults has empty recent and windows', () => {
  expect(sessionDefaults()).toEqual({ recent: [], windows: {} });
});

test('addRecent moves an existing path to the front and dedupes', () => {
  const s = { recent: [{ path: 'a.md', mtime: 1 }, { path: 'b.md', mtime: 2 }], windows: {} };
  const out = addRecent(s, 'b.md', 5);
  expect(out.recent).toEqual([{ path: 'b.md', mtime: 5 }, { path: 'a.md', mtime: 1 }]);
  expect(out.recent.length).toBe(2);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test`
Expected: FAIL (cannot find module `./session`).

- [ ] **Step 3: Write the implementation**

Create `src/lib/tabs/session.ts`:

```ts
import { load as loadStore } from '@tauri-apps/plugin-store';

export interface RecentEntry {
  path: string;
  mtime: number;
}

export interface WindowTab {
  path: string;
  view: 'split' | 'editor' | 'preview';
  ratio: number;
}

export interface WindowEntry {
  tabs: WindowTab[];
  active?: string;
}

export interface Session {
  recent: RecentEntry[];
  windows: Record<string, WindowEntry>;
}

const STORE_NAME = 'session.json';
const MAX_RECENT = 12;

let storePromise: ReturnType<typeof loadStore> | null = null;

function store() {
  if (!storePromise) storePromise = loadStore(STORE_NAME, { autoSave: true });
  return storePromise;
}

export function sessionDefaults(): Session {
  return { recent: [], windows: {} };
}

export function pruneRecent(entries: RecentEntry[], max = MAX_RECENT): RecentEntry[] {
  const seen = new Map<string, RecentEntry>();
  for (const e of entries) {
    if (!seen.has(e.path)) seen.set(e.path, e);
  }
  return [...seen.values()].slice(0, max);
}

export function addRecent(session: Session, path: string, mtime = Date.now()): Session {
  const rest = session.recent.filter((e) => e.path !== path);
  return { ...session, recent: pruneRecent([{ path, mtime }, ...rest]) };
}

export async function loadSession(): Promise<Session> {
  const s = await store();
  const data = (await s.get<Session | null>('session')) ?? sessionDefaults();
  return {
    recent: Array.isArray(data.recent) ? data.recent : [],
    windows: data.windows && typeof data.windows === 'object' ? data.windows : {},
  };
}

export async function saveSession(session: Session): Promise<void> {
  const s = await store();
  await s.set('session', session);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test`
Expected: PASS (the new file's tests pass; existing tests unaffected).

- [ ] **Step 5: Commit**

```bash
git add src/lib/tabs/session.ts src/lib/tabs/session.test.ts
git commit -m "feat: add session store for recent files and window layout

Adds a session.json plugin-store wrapper holding a recent-file list
(newest first, deduped, capped at 12) and a per-window layout map. The
pure helpers (pruneRecent, addRecent, sessionDefaults) are unit tested;
the store read/write follows the same memoized pattern as settings.json."
```

---

### Task 2: TabModel and TabsStore with Monaco adoption

**Files:**
- Create: `src/lib/tabs/TabModel.svelte.ts`
- Create: `src/lib/tabs/TabsStore.svelte.ts`
- Create: `src/lib/tabs/tabs.test.ts`
- Modify: `src/lib/ui/SplitView.svelte`
- Modify: `src/App.svelte`

**Interfaces:**
- Consumes: `createEditor`, `setEditorTheme`, `EditorTheme` from `src/lib/editor/monacoSetup.ts`; `readFile` from `src/lib/doc.ts`; `renderMarkdown` from `src/lib/preview/pipeline.ts`; `ViewMode` from `src/lib/ui/types.ts`.
- Produces: the `TabModel` and `TabsStore` interfaces listed in the phase Interfaces section.

This is the core refactor. SplitView stops owning the Monaco editor and the content; it adopts whatever `TabModel` the active tab is. The editor host element (`editorEl`) is bound by SplitView via `bind:this` and handed to the model, which creates the Monaco instance once per model. This preserves Phase 1 behavior (CSS-hidden panes keep state; scroll sync re-reads stamps on `previewHtml` change).

- [ ] **Step 1: Write the failing test**

Create `src/lib/tabs/tabs.test.ts`. The `TabsStore`/`TabModel` logic is testable without Monaco: the tests never call `ensureEditor`, so no Monaco instance is created.

```ts
import { test, expect } from 'vitest';
import { TabsStore } from './TabsStore.svelte';

function makeStore(readFile: (p: string) => Promise<string>) {
  return new TabsStore({ readFile });
}

test('open reads content and sets path and active', async () => {
  const store = makeStore(async (p) => `content of ${p}`);
  const tab = await store.open('a.md');
  expect(tab.path).toBe('a.md');
  expect(tab.content).toBe('content of a.md');
  expect(store.active).toBe(tab);
});

test('open of same path activates existing tab without re-reading', async () => {
  let reads = 0;
  const store = makeStore(async (p) => { reads++; return `c${p}`; });
  const t1 = await store.open('a.md');
  const t2 = await store.open('a.md');
  expect(t2).toBe(t1);
  expect(store.tabs.length).toBe(1);
  expect(reads).toBe(1);
});

test('newUntitled creates a clean tab with null path', () => {
  const store = makeStore(async () => '');
  const tab = store.newUntitled();
  expect(tab.path).toBeNull();
  expect(tab.content).toBe('');
  expect(tab.dirty).toBe(false);
});

test('dirty reflects content differing from savedContent', async () => {
  const store = makeStore(async (p) => 'original');
  const tab = await store.open('a.md');
  expect(tab.dirty).toBe(false);
  tab.content = 'edited';
  expect(tab.dirty).toBe(true);
  expect(store.dirty).toBe(true);
});

test('snapshot returns plain data with paths and active', async () => {
  const store = makeStore(async (p) => `c${p}`);
  await store.open('a.md');
  await store.open('b.md');
  const snap = store.snapshot();
  expect(snap).toEqual([
    { path: 'a.md', view: 'split', ratio: 0.5, active: false, cursor: { line: 1, col: 1 }, isExternal: false },
    { path: 'b.md', view: 'split', ratio: 0.5, active: true, cursor: { line: 1, col: 1 }, isExternal: false },
  ]);
});

test('close of a clean tab removes it and moves active', async () => {
  const store = makeStore(async (p) => `c${p}`);
  const a = await store.open('a.md');
  await store.open('b.md');
  const ok = await store.close(a);
  expect(ok).toBe(true);
  expect(store.tabs.length).toBe(1);
  expect(store.active?.path).toBe('b.md');
});

test('setContent on a clean tab updates content and savedContent', async () => {
  const store = makeStore(async (p) => 'original');
  const tab = await store.open('a.md');
  tab.setContent('external');
  expect(tab.content).toBe('external');
  expect(tab.savedContent).toBe('external');
  expect(tab.dirty).toBe(false);
});

test('setContent on a dirty tab does not clobber, sets isExternal', async () => {
  const store = makeStore(async (p) => 'original');
  const tab = await store.open('a.md');
  tab.content = 'my edit';
  expect(tab.dirty).toBe(true);
  tab.setContent('external');
  expect(tab.content).toBe('my edit');
  expect(tab.isExternal).toBe(true);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test`
Expected: FAIL (cannot find module `./TabsStore`).

- [ ] **Step 3: Write TabModel**

Create `src/lib/tabs/TabModel.svelte.ts`. This is a runes module (`.svelte.ts`), so `$state`/`$derived` work as class fields.

```ts
import { createEditor } from '../editor/monacoSetup';
import type * as monaco from 'monaco-editor';
import type { ViewMode } from '../ui/types';

export class TabModel {
  path = $state<string | null>(null);
  content = $state('');
  savedContent = $state('');
  view = $state<ViewMode>('split');
  ratio = $state(0.5);
  cursor = $state({ line: 1, col: 1 });
  isExternal = $state(false);
  dirty = $derived(this.content !== this.savedContent);

  editor = $state<monaco.editor.IStandaloneCodeEditor | null>(null);
  editorEl = $state<HTMLDivElement | null>(null);
  // Saved on detach so a re-adopted tab restores its scroll and selection.
  viewState: monaco.editor.ICodeEditorViewState | null = null;

  constructor(opts: { path?: string; content?: string }) {
    if (opts.path !== undefined) this.path = opts.path;
    const c = opts.content ?? '';
    this.content = c;
    this.savedContent = c;
  }

  ensureEditor(): void {
    if (this.editor || !this.editorEl) return;
    const e = createEditor(this.editorEl, 'light');
    e.setValue(this.content);
    e.onDidChangeModelContent(() => {
      this.content = e.getValue();
    });
    e.onDidChangeCursorPosition((ev) => {
      this.cursor = { line: ev.position.lineNumber, col: ev.position.column };
    });
    this.editor = e;
    if (this.viewState) e.restoreViewState(this.viewState);
    e.focus();
  }

  setContent(v: string): void {
    if (v === this.content) return;
    // Never clobber unsaved edits from an external set.
    if (this.dirty) { this.isExternal = true; return; }
    if (this.editor && this.editor.getValue() !== v) this.editor.setValue(v);
    this.content = v;
    this.savedContent = v;
  }

  getCursor() {
    return this.cursor;
  }

  detach(): void {
    if (this.editor) {
      this.viewState = this.editor.saveViewState();
      this.editor.dispose();
      this.editor = null;
    }
  }

  dispose(): void {
    this.detach();
  }
}
```

- [ ] **Step 4: Write TabsStore**

Create `src/lib/tabs/TabsStore.svelte.ts`:

```ts
import { TabModel } from './TabModel.svelte';

export interface TabInfo {
  path: string | null;
  view: string;
  ratio: number;
  active: boolean;
  cursor: { line: number; col: number };
  isExternal: boolean;
}

export class TabsStore {
  tabs = $state<TabModel[]>([]);
  active = $state<TabModel | null>(null);
  dirty = $derived(this.tabs.some((t) => t.dirty));

  constructor(private deps: { readFile: (p: string) => Promise<string> }) {}

  async open(path: string): Promise<TabModel> {
    const existing = this.tabs.find((t) => t.path === path);
    if (existing) { this.active = existing; return existing; }
    const content = await this.deps.readFile(path);
    const tab = new TabModel({ path, content });
    this.tabs.push(tab);
    this.active = tab;
    return tab;
  }

  newUntitled(): TabModel {
    const tab = new TabModel({});
    this.tabs.push(tab);
    this.active = tab;
    return tab;
  }

  setActive(tab: TabModel): void {
    this.active = tab;
  }

  async close(tab: TabModel): Promise<boolean> {
    // The dirty guard (ask) is the caller's job; App checks tab.dirty and
    // asks before invoking close. Here we just remove and dispose.
    const idx = this.tabs.indexOf(tab);
    if (idx < 0) return false;
    tab.dispose();
    this.tabs = this.tabs.filter((t) => t !== tab);
    if (this.active === tab) {
      this.active = this.tabs[idx] ?? this.tabs[idx - 1] ?? null;
    }
    return true;
  }

  anyDirty(): boolean {
    return this.tabs.some((t) => t.dirty);
  }

  snapshot(): TabInfo[] {
    return this.tabs.map((t) => ({
      path: t.path,
      view: t.view,
      ratio: t.ratio,
      active: t === this.active,
      cursor: t.getCursor(),
      isExternal: t.isExternal,
    }));
  }

  async load(paths: string[], opts: { active?: string } = {}): Promise<void> {
    for (const p of paths) {
      if (!p) continue;
      try { await this.open(p); } catch { /* skip unreadable files */ }
    }
    if (opts.active) {
      const a = this.tabs.find((t) => t.path === opts.active);
      if (a) this.active = a;
    }
  }

  dispose(): void {
    for (const t of this.tabs) t.dispose();
    this.tabs = [];
    this.active = null;
  }
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 6: Wire SplitView to adopt a TabModel**

Modify `src/lib/ui/SplitView.svelte`. Replace the `content`/`theme`/`view`/`onContentChange`/`onCursorChange` props with a single `model: TabModel` prop (plus `theme` for the preview render, which stays app-level). The component now:
- Binds `editorEl` to a host div via `bind:this`; a `$effect` sets `model.editorEl = el`, calls `model.ensureEditor()`, subscribes the editor's scroll, and disposes on cleanup.
- Derives `previewVisible`/`editorVisible` from `model.view`.
- The render effect reads `model.content` and `theme`.
- The content-to-model and stamp-refresh effects key off `model.content` / `previewHtml`.
- Scroll sync reads `model.editor` (replace every `editor` reference with `model.editor`).

Replace the `<script>` block (through the scroll-sync section) with:

```ts
import { renderMarkdown } from '../preview/pipeline';
import { setEditorTheme, type EditorTheme } from '../editor/monacoSetup';
import type { TabModel } from '../tabs/TabModel.svelte';
import './preview-bridge.css';
import { lineAtOffset, topForLine, prepareStamps, type LineStamp } from '../sync/sync';
import { Range } from 'monaco-editor';

let {
  model,
  theme,
} = $props<{
  model: TabModel;
  theme: EditorTheme;
}>();

let editorEl = $state<HTMLDivElement | null>(null);
let previewEl = $state<HTMLElement | null>(null);
let previewHtml = $state('');

const previewVisible = $derived(model.view === 'split' || model.view === 'preview');
const editorVisible = $derived(model.view === 'split' || model.view === 'editor');

let renderSeq = 0;
let renderTimer: ReturnType<typeof setTimeout> | undefined;
$effect(() => {
  void model.content;
  void theme;
  void previewVisible;
  clearTimeout(renderTimer);
  const seq = ++renderSeq;
  renderTimer = setTimeout(async () => {
    if (!previewVisible) return;
    try {
      const html = await renderMarkdown(model.content, { theme });
      if (seq === renderSeq) previewHtml = html;
    } catch {
      // Leave the last successful render in place.
    }
  }, 100);
  return () => clearTimeout(renderTimer);
});

$effect(() => { void model.view; if (model.editor) model.editor.layout(); });

// Adopt the model's editor into this element. The model creates the Monaco
// instance once; switching tabs binds a different model to the same host,
// disposing the previous model's editor in its cleanup. `m` is captured
// because the cleanup runs AFTER the `model` prop has been updated to the
// new tab; using the prop directly there would dispose the NEW model and
// leak the old Monaco editor.
$effect(() => {
  const m = model;
  const el = editorEl;
  if (!el) return;
  m.editorEl = el;
  m.ensureEditor();
  const editor = m.editor;
  const scrollSub = editor?.onDidScrollChange(onEditorScroll);
  return () => {
    scrollSub?.dispose();
    m.editorEl = null;
    m.detach();
  };
});

$effect(() => {
  void previewEl;
  if (previewEl) previewEl.addEventListener('scroll', onPreviewScroll, { passive: true });
  return () => { previewEl?.removeEventListener('scroll', onPreviewScroll); };
});

$effect(() => {
  void previewHtml;
  refreshStamps();
});

// Keep the monaco model value in sync with external content sets.
$effect(() => {
  void model.content;
  const e = model.editor;
  if (e && e.getValue() !== model.content) e.setValue(model.content);
});

$effect(() => { void theme; setEditorTheme(theme); });
```

Keep the entire scroll-sync section (from `let editorProgrammatic = false;` through `onPreviewScroll`) as it is, but replace every `editor` reference with `model.editor`, and `refreshStamps`/`clampScrollTop`/`editorLineAtTop` accordingly (they already read the editor; point them at `model.editor`).

The template becomes:
```svelte
<div class="container">
  <div
    bind:this={editorEl}
    class="pane editor-pane"
    class:hidden={!editorVisible}
    class:split-edge={editorVisible && previewVisible}
    style={previewVisible && editorVisible ? `flex: 0 0 ${model.ratio * 100}%` : undefined}
  ></div>
  <div
    bind:this={previewEl}
    class="pane preview"
    class:hidden={!previewVisible}
    role="document"
  >{@html previewHtml}</div>
</div>
```
(the `style` makes the editor pane's width follow the per-tab `ratio`; in single-pane modes the pane is the only visible one and flexes to fill.)

- [ ] **Step 7: Wire App.svelte to TabsStore**

Modify `src/App.svelte`:
- Add `import { TabsStore } from './lib/tabs/TabsStore.svelte';` (`readFile` is already imported from `./lib/doc`; keep `writeFile`, `pickFileToOpen`, `pickSavePath`).
- Add `const store = new TabsStore({ readFile });` at component scope (a plain `let`/`const`; the store's internals are runes).
- Remove the `content`, `savedContent`, `cursor`, `view` state. Replace with derived values from `store.active`:
  - `const active = $derived(store.active);`
  - `const dirty = $derived(!!active?.dirty);`
  - `const words = $derived(active ? countWords(active.content) : 0);`
  - `const time = $derived(active ? readingTime(active.content) : '0 min');`
  - `const bytes = $derived(active ? new TextEncoder().encode(active.content).length : 0);`
  - `const path = $derived(active?.path ?? null);`
  - `const activeView = $derived(active?.view ?? null);`
- `doOpen`: `const picked = await pickFileToOpen(); if (!picked) return; error = ''; try { await store.open(picked); } catch (e) { error = String(e); }`
- `doSave`: `const tab = store.active; if (!tab) return; error = ''; if (!tab.path) { doSaveAs(); return; } try { await writeFile(tab.path, tab.content); tab.savedContent = tab.content; } catch (e) { error = String(e); }`
- `doSaveAs`: `const tab = store.active; if (!tab) return; const picked = await pickSavePath(tab.path ? tab.path.split(/[\\/]/).pop() : 'untitled.md'); if (!picked) return; error = ''; try { await writeFile(picked, tab.content); tab.path = picked; tab.savedContent = tab.content; } catch (e) { error = String(e); }`
- The Ctrl+S handler now uses `dirty` and `path` as derived (no change to logic).
- Render: replace the `{#if content || path}` SplitView block with:
```svelte
{#if store.tabs.length === 0}
  <div class="empty">Open a file to begin.</div>
{:else}
  <SplitView model={store.active!} {theme} />
{/if}
```
- Keep the `error` bar and StatusBar. Add `const cursor = $derived(active?.cursor ?? { line: 1, col: 1 });` and pass `line={cursor.line}` / `col={cursor.col}` to the StatusBar.
- Keep the Toolbar's existing props working for now: pass `path={path}`, `dirty={dirty}`, `view={activeView ?? 'split'}`, `onView={(v) => { if (store.active) store.active.view = v; }}`, and the existing `onOpen`/`onSave`/`onSaveAs`/`onTheme`. (Task 4 changes the Toolbar to `activeView`/`hasTab` and adds the New/Window buttons; do not do that in this task.)

- [ ] **Step 8: Run check and test**

Run: `npm run check && npm run test`
Expected: check 0 errors; all tests pass.

- [ ] **Step 9: Commit**

```bash
git add src/lib/tabs/TabModel.svelte.ts src/lib/tabs/TabsStore.svelte.ts src/lib/tabs/tabs.test.ts src/lib/ui/SplitView.svelte src/App.svelte
git commit -m "feat: add tabs with per-tab Monaco models and view mode

Introduce a TabModel (one Monaco editor, content, view, cursor, and
dirty flag per document) and a TabsStore that owns the tab list and
active tab. SplitView now adopts the active tab's editor instead of
creating its own, so switching tabs preserves each document's model,
cursor, and scroll. App drives everything through the store."
```

---

### Task 3: Home view with recent files

**Files:**
- Create: `src/lib/ui/HomeView.svelte`
- Modify: `src/App.svelte`

**Interfaces:**
- Consumes: `RecentEntry`, `loadSession`, `addRecent`, `saveSession`, `type Session` from `src/lib/tabs/session.ts`; `TabsStore.open`/`newUntitled`.
- Produces: a home screen shown when no tabs are open, listing recent files (click to open) plus "New file" and "Open file" buttons.

- [ ] **Step 1: Write the component**

Create `src/lib/ui/HomeView.svelte`:

```svelte
<script lang="ts">
  import type { RecentEntry } from '../tabs/session';

  let {
    recent,
    onOpen,
    onPick,
    onNew,
  } = $props<{
    recent: RecentEntry[];
    onOpen: (path: string) => void;
    onPick: () => void;
    onNew: () => void;
  }>();

  function name(p: string): string {
    return p.split(/[\\/]/).pop() ?? p;
  }
</script>

<div class="home">
  <h1>Downbeat</h1>
  <div class="actions">
    <button class="primary" onclick={onNew}>New file</button>
    <button onclick={onPick}>Open file...</button>
  </div>
  {#if recent.length > 0}
    <h2>Recent</h2>
    <div class="recent" role="list">
      {#each recent as r (r.path)}
        <button class="row" onclick={() => onOpen(r.path)} title={r.path}>
          <span class="name">{name(r.path)}</span>
          <span class="path">{r.path}</span>
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .home {
    flex: 1; display: flex; flex-direction: column; align-items: center;
    justify-content: center; gap: 16px; padding: 24px; overflow-y: auto;
  }
  h1 { font-size: 28px; margin: 0; font-weight: 600; }
  .actions { display: flex; gap: 8px; }
  button {
    cursor: pointer; padding: 6px 14px; border: 1px solid var(--border, #d0d7de);
    border-radius: 6px; background: transparent; font-size: 13px;
  }
  button.primary { background: var(--border, #d0d7de); }
  h2 { font-size: 13px; color: var(--muted, #656d76); align-self: flex-start; margin: 12px 0 0; }
  .recent {
    display: flex; flex-direction: column; width: min(560px, 90%);
    border: 1px solid var(--border, #d0d7de); border-radius: 8px; overflow: hidden;
  }
  .recent button {
    display: flex; flex-direction: column; align-items: flex-start; gap: 2px;
    width: 100%; padding: 8px 12px; cursor: pointer; text-align: left;
    border: none; border-bottom: 1px solid var(--border, #d0d7de);
    border-radius: 0; background: transparent; font-size: 13px;
  }
  .recent button:last-child { border-bottom: none; }
  .recent button:hover { background: rgba(127, 127, 127, 0.08); }
  .name { font-size: 13px; }
  .path { font-size: 11px; color: var(--muted, #656d76); overflow: hidden; text-overflow: ellipsis; }
  :global(html[data-theme='dark']) .recent button:hover { background: rgba(139, 148, 158, 0.1); }
</style>
```

- [ ] **Step 2: Wire into App.svelte**

In `src/App.svelte`:
- Add `import HomeView from './lib/ui/HomeView.svelte';` and `import { loadSession, addRecent, saveSession, type Session } from './lib/tabs/session';`
- Add `let session = $state<Session | null>(null);` and a one-time load `$effect`:
```ts
$effect(() => {
  let active = true;
  void loadSession().then((s) => { if (active) session = s; });
  return () => { active = false; };
});
```
- Add `async function noteRecent(p: string) { if (!p) return; const s = (await loadSession()); const updated = addRecent(s, p); await saveSession(updated); session = updated; }`
- Add `async function openPath(p: string) { error = ''; try { await store.open(p); await noteRecent(p); } catch (e) { error = String(e); } }`
- Replace the `<div class="empty">Open a file to begin.</div>` branch with:
```svelte
{#if session}
  <HomeView recent={session.recent} onOpen={openPath} onPick={doOpen} onNew={() => store.newUntitled()} />
{:else}
  <div class="empty">Loading...</div>
{/if}
```
- Call `await noteRecent(picked)` at the end of `doOpen`, and `await noteRecent(picked)` in `doSaveAs` (after setting `tab.path`), and `await noteRecent(tab.path)` in `doSave` (after a successful save).

- [ ] **Step 3: Run check and test**

Run: `npm run check && npm run test`
Expected: check 0 errors; tests pass.

- [ ] **Step 4: Commit**

```bash
git add src/lib/ui/HomeView.svelte src/App.svelte
git commit -m "feat: add home view with recent files

When no tabs are open, show a centered home screen with New file and
Open file actions and a clickable list of the 12 most recently opened
documents (newest first). Recent files are read from the session store
and updated as files are opened or saved."
```

---

### Task 4: TabBar and per-tab view mode

**Files:**
- Create: `src/lib/ui/TabBar.svelte`
- Modify: `src/lib/ui/Toolbar.svelte`
- Modify: `src/App.svelte`

**Interfaces:**
- Consumes: `TabsStore`, `TabModel`; `ask` from `@tauri-apps/plugin-dialog`.
- Produces: a tab strip below the toolbar; each tab shows its filename (or "Untitled"), a dirty dot, and a close button. The mode segment in the Toolbar now edits the active tab's `view`. Closing a dirty tab asks before discarding.

- [ ] **Step 1: Write TabBar**

Create `src/lib/ui/TabBar.svelte`:

```svelte
<script lang="ts">
  import type { TabModel } from '../tabs/TabModel.svelte';

  let {
    tabs,
    active,
    onActivate,
    onClose,
  } = $props<{
    tabs: TabModel[];
    active: TabModel | null;
    onActivate: (tab: TabModel) => void;
    onClose: (tab: TabModel) => void;
  }>();

  function name(t: TabModel): string {
    if (t.path) return t.path.split(/[\\/]/).pop() ?? t.path;
    return 'Untitled';
  }
</script>

<div class="tabbar" role="tablist" aria-label="Open documents">
  {#each tabs as tab (tab)}
    <div
      class="tab"
      role="tab"
      aria-selected={tab === active}
      class:active={tab === active}
      tabindex="0"
      onclick={() => onActivate(tab)}
      onkeydown={(e) => {
        // Only act when the tab itself is focused, not the inner close button.
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onActivate(tab); }
      }}
    >
      <span class="label">{tab.dirty ? '• ' : ''}{name(tab)}</span>
      <button class="close" aria-label={`Close ${name(tab)}`}
        onclick={(e) => { e.stopPropagation(); onClose(tab); }}>×</button>
    </div>
  {/each}
</div>

<style>
  .tabbar {
    display: flex; align-items: stretch; gap: 2px; padding: 4px 8px 0;
    border-bottom: 1px solid var(--border, #d0d7de);
    background: var(--toolbar-bg, #f6f8fa); overflow-x: auto;
  }
  :global(html[data-theme='dark']) .tabbar { background: #161b22; }
  .tab {
    display: flex; align-items: center; gap: 6px; border: none;
    border-top: 2px solid transparent; background: transparent;
    padding: 6px 10px; cursor: pointer; font-size: 12px; white-space: nowrap;
  }
  .tab.active { border-top-color: var(--muted, #656d76); }
  .label { max-width: 180px; overflow: hidden; text-overflow: ellipsis; }
  .close {
    opacity: 0.5; padding: 0 2px; cursor: pointer;
    background: transparent; border: none; font: inherit; color: inherit; line-height: 1;
  }
  .close:hover { opacity: 1; }
</style>
```

- [ ] **Step 2: Update Toolbar**

Modify `src/lib/ui/Toolbar.svelte`:
- Replace the `view: ViewMode` prop with `activeView: ViewMode | null` and `hasTab: boolean`; add `onNew: () => void` and `onNewWindow: () => void`.
- Update the props type to:
```ts
let {
  path,
  dirty,
  theme,
  activeView,
  hasTab,
  onOpen,
  onSave,
  onSaveAs,
  onNew,
  onNewWindow,
  onTheme,
  onView,
} = $props<{
  path: string | null;
  dirty: boolean;
  theme: EditorTheme;
  activeView: ViewMode | null;
  hasTab: boolean;
  onOpen: () => void;
  onSave: () => void;
  onSaveAs: () => void;
  onNew: () => void;
  onNewWindow: () => void;
  onTheme: (t: EditorTheme) => void;
  onView: (v: ViewMode) => void;
}>();
```
- Replace the template body with:
```svelte
<div class="toolbar">
  <button onclick={onNew}>New</button>
  <button onclick={onOpen}>Open</button>
  <button onclick={onSave} disabled={!dirty}>Save</button>
  <button onclick={onSaveAs} disabled={!hasTab}>Save As</button>
  <button onclick={onNewWindow} disabled={!hasTab}>Window</button>
  <span class="spacer"></span>
  {#if path}<span class="title" title={path}>{dirty ? '• ' : ''}{path.split(/[\\/]/).pop()}</span>{/if}
  <div class="modes" role="group" aria-label="View mode" class:disabled={!hasTab}>
    {#each modes as m}
      <button class:active={activeView === m} onclick={() => onView(m)}>{m}</button>
    {/each}
  </div>
  <button class="theme" onclick={() => onTheme(theme === 'dark' ? 'light' : 'dark')}>
    {theme === 'dark' ? 'light' : 'dark'}
  </button>
</div>
```
- Add `.modes.disabled { opacity: 0.5; pointer-events: none; }` to the `<style>` block.

- [ ] **Step 3: Wire App**

In `src/App.svelte`:
- Add `import TabBar from './lib/ui/TabBar.svelte';` and `import { ask } from '@tauri-apps/plugin-dialog';`
- Add `async function closeTab(tab: TabModel) { if (tab.dirty) { const ok = await ask('Discard unsaved changes in ' + (tab.path ?? 'Untitled') + '?', { kind: 'warning', okLabel: 'Discard' }); if (!ok) return; } await store.close(tab); }` (import `type TabModel` from `./lib/tabs/TabModel.svelte`).
- Insert between `<Toolbar .../>` and the split/home block:
```svelte
{#if store.tabs.length > 0}
  <TabBar tabs={store.tabs} active={store.active} onActivate={(t) => store.setActive(t)} onClose={closeTab} />
{/if}
```
- Update the `<Toolbar>` call to pass `activeView={activeView}`, `hasTab={store.tabs.length > 0}`, `onNew={() => store.newUntitled()}`, `onNewWindow={() => { /* Task 6 wires this */ }}`, and `onView={(v) => { if (store.active) store.active.view = v; }}`. Remove the old `view={...}` prop.

- [ ] **Step 4: Run check and test**

Run: `npm run check && npm run test`
Expected: check 0 errors; tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/lib/ui/TabBar.svelte src/lib/ui/Toolbar.svelte src/App.svelte
git commit -m "feat: add tab bar with per-tab view mode and close

Add a tab strip showing each open document with a dirty indicator and
a close button. The view-mode segment now edits the active tab's view
instead of a global one, and the toolbar gains New and Window actions.
Closing a dirty tab asks before discarding unsaved changes."
```

---

### Task 5: Session restore and autosave

**Files:**
- Modify: `src/App.svelte`

**Interfaces:**
- Consumes: `TabsStore.load`, `snapshot`; `loadSession`/`saveSession`/`Session`; `@tauri-apps/api` `WebviewWindow` is NOT needed here (window bootstrap is detected from the URL query).
- Produces: on launch, the main window reopens its last tab set (or the most recent file as a fallback) and focuses the last active tab. Tab open/close/switch/save debounce-saves this window's tab list and recent to `session.json`.

- [ ] **Step 1: Add window bootstrap detection**

In `src/App.svelte`, add near the top of the script:
```ts
const params = new URLSearchParams(location.search);
const myLabel = params.get('win') ?? 'main';
const startupFiles = (params.get('files') ?? '').split(',').filter(Boolean);
const isCoordinator = myLabel === 'main';
```
`main` is Tauri's default label for the initial window; it is always the coordinator. New windows get `?win=<label>&files=...` (Task 6).

- [ ] **Step 2: Restore on launch**

Add a reactive `$effect` keyed on `session` in `src/App.svelte` (it must run AFTER the session load `$effect` from Task 3 has populated `session`):
```ts
let restored = false;
$effect(() => {
  void session;
  if (restored || !session) return;
  if (startupFiles.length > 0) {
    // New window: open just the paths (default view/ratio).
    restored = true;
    void store.load(startupFiles);
    return;
  }
  if (isCoordinator) {
    restored = true;
    void (async () => {
      const entry = session!.windows[myLabel];
      if (entry?.tabs?.length) {
        for (const wt of entry.tabs) {
          try {
            const tab = await store.open(wt.path);
            tab.view = wt.view;
            tab.ratio = wt.ratio;
          } catch { /* skip unreadable files */ }
        }
        if (entry.active) {
          const a = store.tabs.find((t) => t.path === entry.active);
          if (a) store.setActive(a);
        }
      } else if (session!.recent.length > 0) {
        await store.load([session!.recent[0].path]);
      }
    })();
  } else {
    restored = true;
  }
});
```
(`startupFiles` takes precedence for new windows even before `session` loads; the coordinator waits for `session` and restores each tab's view and split ratio from `entry.tabs`.)

- [ ] **Step 3: Autosave the session (debounced)**

Add to `src/App.svelte`:
```ts
let saveTimer: ReturnType<typeof setTimeout> | undefined;
function scheduleSessionSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    void (async () => {
      const s = await loadSession();
      s.windows[myLabel] = {
        tabs: store.tabs
          .filter((t) => t.path)
          .map((t) => ({ path: t.path as string, view: t.view, ratio: t.ratio })),
        active: store.active?.path,
      };
      await saveSession(s);
    })();
  }, 400);
}
```
Call `scheduleSessionSave()` from `doOpen`, `openPath`, `doSave`, `doSaveAs`, `closeTab` (after the close succeeds), and after `store.setActive` (wrap the TabBar `onActivate` handler: `(t) => { store.setActive(t); scheduleSessionSave(); }`) and after the `onView` handler.

- [ ] **Step 4: Run check and test**

Run: `npm run check && npm run test`
Expected: check 0 errors; tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/App.svelte
git commit -m "feat: restore and autosave the open-document session

On launch the main window reopens the tabs it had last (or the most
recent file as a fallback) and focuses the last active tab. The window
tab list and recent files autosave to session.json, debounced, whenever
tabs open, close, switch, or are saved."
```

---

### Task 6: Multiple windows with tab ownership

**Files:**
- Create: `src/lib/tabs/windows.ts`
- Modify: `src/App.svelte`
- Modify: `src-tauri/capabilities/default.json`

**Interfaces:**
- Consumes: `WebviewWindow` from `@tauri-apps/api/webviewWindow`; `getCurrentWindow` from `@tauri-apps/api/window`; `loadSession`/`saveSession`; `TabsStore`.
- Produces: a "Window" action that opens the active named tab in a new window and removes it here; new windows load with `?win=&files=`; the coordinator tracks the per-window registry, persists it, and restores each window's tab set on launch.

- [ ] **Step 1: Add ACL permissions**

Edit `src-tauri/capabilities/default.json` `permissions` to add:
```json
"core:webview:allow-create-webview-window",
"core:window:allow-set-title",
"core:window:allow-set-focus",
"core:window:allow-is-focused",
"core:window:allow-destroy"
```
(These identifiers exist in `src-tauri/gen/schemas/desktop-schema.json`; `core:webview:allow-create-webview-window` is NOT in `core:webview:default`, so it must be listed explicitly.)

- [ ] **Step 2: Add the window helper**

Create `src/lib/tabs/windows.ts`:
```ts
import { WebviewWindow } from '@tauri-apps/api/webviewWindow';

let counter = 0;

export async function openWindowWithFiles(paths: string[]): Promise<void> {
  counter += 1;
  const label = `win-${Date.now().toString(36)}-${counter}`;
  const query = `?win=${encodeURIComponent(label)}&files=${encodeURIComponent(paths.join(','))}`;
  const base = location.origin + location.pathname;
  const win = new WebviewWindow(label, {
    url: `${base}${query}`,
    title: 'Downbeat',
    width: 1024,
    height: 768,
    x: 60 * counter,
    y: 60 * counter,
  });
  await win.once('tauri://created');
  void win.once('tauri://error');
}
```

- [ ] **Step 3: Wire the Window action and registry**

In `src/App.svelte`:
- Add `import { openWindowWithFiles } from './lib/tabs/windows';` and `import { getCurrentWindow } from '@tauri-apps/api/window';`
- Replace the `onNewWindow={() => { /* Task 6 wires this */ }}` placeholder (added in Task 4) with:
```ts
async function onNewWindow() {
  const tab = store.active;
  if (!tab || !tab.path) return;
  await openWindowWithFiles([tab.path]);
  await store.close(tab);
  scheduleSessionSave();
}
```
- Coordinator registry: only the coordinator listens for new windows and persists them. Add:
```ts
if (isCoordinator) {
  void getCurrentWindow().listen<{
    label: string;
    tabs: { path: string; view: 'split' | 'editor' | 'preview'; ratio: number }[];
    active?: string;
  }>('db-windows-ack', async (e) => {
    const s = await loadSession();
    s.windows[e.payload.label] = { tabs: e.payload.tabs, active: e.payload.active };
    await saveSession(s);
    session = s;
  });
}
```
- New (non-coordinator) windows report to the coordinator after opening their files. Add at the end of the restore `$effect`'s non-coordinator branch:
```ts
} else {
  restored = true;
  // Open the startup files, then report this window's tab set to the coordinator.
  void store.load(startupFiles).then(() => {
    void getCurrentWindow().emitTo('main', 'db-windows-ack', {
      label: myLabel,
      tabs: store.tabs
        .filter((t) => t.path)
        .map((t) => ({ path: t.path as string, view: t.view, ratio: t.ratio })),
      active: store.active?.path,
    });
  });
}
```
Note: for non-coordinator windows, `startupFiles` is always non-empty (Task 6 windows are created with files). If a non-coordinator window could have no files, skip the ack.

- [ ] **Step 4: Run check and test**

Run: `npm run check && npm run test`
Expected: check 0 errors; tests pass. (Multi-window behavior needs a display; human-verify.)

- [ ] **Step 5: Commit**

```bash
git add src/lib/tabs/windows.ts src/App.svelte src-tauri/capabilities/default.json
git commit -m "feat: open a tab in a new window and track window layout

The Window action spawns a new Tauri window loading the active
document, removes the tab from the current window, and cascades the new
window position. The main window acts as coordinator: new windows report
their tab set on launch and the coordinator persists the per-window
layout so restore and close stay consistent."
```

---

### Task 7: File watching with reload-or-prompt

**Files:**
- Modify: `src-tauri/Cargo.toml`
- Modify: `src-tauri/src/lib.rs`
- Modify: `src/App.svelte`

**Interfaces:**
- Consumes: `notify` 8 (Rust).
- Produces: `watch_file(path)` / `unwatch_file(path)` Tauri commands; a `file-changed` event (broadcast via `app.emit`) with payload `{ path }`; App reloads a clean tab on change and flags a dirty tab.

- [ ] **Step 1: Add the notify dependency**

Run in `src-tauri`: `cargo add notify` (dry-run verified notify 8.2.0 resolves).

- [ ] **Step 2: Implement the watcher in Rust**

Replace `src-tauri/src/lib.rs` with a version that keeps live watchers in app state (a `RecommendedWatcher` dropped at end-of-function stops immediately, so it must be stored):

```rust
use std::collections::HashMap;
use std::path::Path;
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, State};
use notify::{Config, Event, RecommendedWatcher, RecursiveMode, Watcher};

// A watcher handle boxed so it can live in a type-erased registry keyed by id.
type LiveWatcher = Box<dyn std::any::Any + Send>;

struct WatcherState {
    paths: Mutex<HashMap<String, usize>>,
    live: Mutex<HashMap<usize, LiveWatcher>>,
    counter: Mutex<usize>,
}

impl Default for WatcherState {
    fn default() -> Self {
        Self {
            paths: Mutex::new(HashMap::new()),
            live: Mutex::new(HashMap::new()),
            counter: Mutex::new(0),
        }
    }
}

#[tauri::command]
fn read_file(path: String) -> Result<String, String> {
    std::fs::read_to_string(&path).map_err(|e| format!("{path}: {e}"))
}

#[tauri::command]
fn write_file(path: String, content: String) -> Result<(), String> {
    std::fs::write(&path, content).map_err(|e| format!("{path}: {e}"))
}

#[tauri::command]
fn watch_file(app: AppHandle, state: State<WatcherState>, path: String) -> Result<(), String> {
    if state.paths.lock().unwrap().contains_key(&path) {
        return Ok(());
    }
    let app2 = app.clone();
    let path2 = path.clone();
    let mut watcher = RecommendedWatcher::new(
        move |res: Result<Event, notify::Error>| {
            if let Ok(ev) = res {
                for p in &ev.paths {
                    if p.to_string_lossy() == path2 {
                        // Broadcast to all webviews; each window ignores paths
                        // it does not have open.
                        let _ = app2.emit("file-changed", serde_json::json!({ "path": path2 }));
                    }
                }
            }
        },
        Config::default(),
    )
    .map_err(|e| e.to_string())?;
    watcher
        .watch(Path::new(&path), RecursiveMode::NonRecursive)
        .map_err(|e| e.to_string())?;
    let id = {
        let mut c = state.counter.lock().unwrap();
        let id = *c;
        *c += 1;
        id
    };
    state.paths.lock().unwrap().insert(path.clone(), id);
    state.live.lock().unwrap().insert(id, Box::new(watcher));
    Ok(())
}

#[tauri::command]
fn unwatch_file(state: State<WatcherState>, path: String) -> Result<(), String> {
    if let Some(id) = state.paths.lock().unwrap().remove(&path) {
        // Dropping the boxed watcher stops it.
        state.live.lock().unwrap().remove(&id);
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(WatcherState::default())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .invoke_handler(tauri::generate_handler![read_file, write_file, watch_file, unwatch_file])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

- [ ] **Step 3: Add the frontend watcher wiring**

In `src/App.svelte`:
- Add `import { invoke } from '@tauri-apps/api/core';` (already imported via doc.ts? `doc.ts` imports it; App may need its own import) and ensure `import { getCurrentWindow } from '@tauri-apps/api/window';`.
- Add `async function watch(p: string) { try { await invoke('watch_file', { path: p }); } catch {} }` and `async function unwatch(p: string) { try { await invoke('unwatch_file', { path: p }); } catch {} }`
- Call `void watch(p)` in `openPath`, `doOpen`, and `doSaveAs` (anywhere a named tab becomes open), and `void unwatch(tab.path)` in `closeTab` (only if `tab.path`).
- Add a one-time `$effect` listening for `file-changed`:
```ts
$effect(() => {
  let active = true;
  let unlisten: (() => void) | undefined;
  void getCurrentWindow()
    .listen<{ path: string }>('file-changed', (e) => {
      if (!active) return;
      const tab = store.tabs.find((t) => t.path === e.payload.path);
      if (!tab) return;
      if (tab.dirty) {
        tab.isExternal = true;
        return;
      }
      void readFile(e.payload.path)
        .then((fresh) => tab.setContent(fresh))
        .catch(() => {});
    })
    .then((u) => { if (active) unlisten = u; });
  return () => { active = false; unlisten?.(); };
});
```

- [ ] **Step 4: Run check, test, and cargo check**

Run: `npm run check && npm run test && (cd src-tauri && cargo check)`
Expected: all pass. (Actual reload behavior needs a display; human-verify.)

- [ ] **Step 5: Commit**

```bash
git add src-tauri/Cargo.toml src-tauri/Cargo.lock src-tauri/src/lib.rs src/App.svelte
git commit -m "feat: watch open files and reload on external change

Add Rust watch_file/unwatch_file commands backed by the notify crate
that emit a file-changed event when an open document changes on disk.
A clean tab reloads silently from disk; a dirty tab is flagged so the
unsaved-changes guard can prompt before any overwrite."
```

---

### Task 8: Drag and drop open, image paste, and unsaved-changes guards

**Files:**
- Create: `src/lib/ui/ImagePaste.svelte`
- Modify: `src/App.svelte`
- Modify: `src/lib/doc.ts`
- Modify: `src/lib/tabs/TabModel.svelte.ts`
- Modify: `src/lib/tabs/tabs.test.ts`
- Modify: `src-tauri/src/lib.rs`
- Modify: `samples/markdown-syntax.md`

**Interfaces:**
- Consumes: `getCurrentWindow().onDragDropEvent`; `ask`; `invoke` (`write_file_bytes`); `TabsStore`, `TabModel`, `watch` (App-level, Task 7).
- Produces: dropping `.md` files on the window opens them; pasting an image in the editor of a named document writes a file next to the document and inserts a markdown image link; closing the window with unsaved changes asks first; an external change to a **dirty** tab prompts (reload-discard or keep edits) and reloads silently only for a **clean** tab; restored tabs are file-watched so the same behavior holds after a relaunch.
- New: `TabModel.reload(v: string): void` — apply an external value the user has accepted: sets content **and** savedContent (so the tab is no longer dirty), clears `isExternal`, and updates the live editor if present.

- [ ] **Step 1: Add write_file_bytes to Rust and writeImage to doc.ts**

Add to `src-tauri/src/lib.rs` (after `write_file`):
```rust
#[tauri::command]
fn write_file_bytes(path: String, data: Vec<u8>) -> Result<(), String> {
    std::fs::write(&path, data).map_err(|e| format!("{path}: {e}"))
}
```
and register it: `tauri::generate_handler![read_file, write_file, write_file_bytes, watch_file, unwatch_file]`.

Append to `src/lib/doc.ts`:
```ts
export async function writeImage(path: string, data: Uint8Array): Promise<void> {
  await invoke('write_file_bytes', { path, data: Array.from(data) });
}
```

- [ ] **Step 2: Add `TabModel.reload` with a failing test**

Add to `src/lib/tabs/tabs.test.ts` (after the existing `setContent on a dirty tab` test):
```ts
test('reload applies an external value, clears dirty and isExternal', async () => {
  const store = makeStore(async () => 'original');
  const tab = await store.open('a.md');
  tab.content = 'my edit';
  expect(tab.dirty).toBe(true);
  tab.isExternal = true;
  tab.reload('from-disk');
  expect(tab.content).toBe('from-disk');
  expect(tab.savedContent).toBe('from-disk');
  expect(tab.dirty).toBe(false);
  expect(tab.isExternal).toBe(false);
});
```

Add the method to `src/lib/tabs/TabModel.svelte.ts` (after `setContent`):
```ts
  // Apply a value the user has accepted from disk: clears the dirty state
  // and the external flag so a later save does not fight the reload.
  reload(v: string): void {
    if (this.editor && this.editor.getValue() !== v) this.editor.setValue(v);
    this.content = v;
    this.savedContent = v;
    this.isExternal = false;
  }
```

- [ ] **Step 3: Add drag and drop to App**

In `src/App.svelte`, add a one-time `$effect`:
```ts
$effect(() => {
  let active = true;
  let unlisten: (() => void) | undefined;
  void getCurrentWindow()
    .onDragDropEvent((e) => {
      if (!active || e.payload.type !== 'drop') return;
      for (const p of e.payload.paths) {
        const lower = p.toLowerCase();
        if (lower.endsWith('.md') || lower.endsWith('.markdown')) {
          void openPath(p);
        }
      }
    })
    .then((u) => { if (active) unlisten = u; });
  return () => { active = false; unlisten?.(); };
});
```

- [ ] **Step 4: Create ImagePaste**

Create `src/lib/ui/ImagePaste.svelte`:
```svelte
<script lang="ts">
  import { Range } from 'monaco-editor';
  import type { TabModel } from '../tabs/TabModel.svelte';
  import { writeImage } from '../doc';

  let { model } = $props<{ model: TabModel | null }>();

  function handlePaste(e: ClipboardEvent) {
    const m = model;
    if (!m || !m.path || !m.editor) return;
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const file = item.getAsFile();
        if (!file) return;
        void (async () => {
          const bytes = new Uint8Array(await file.arrayBuffer());
          const base = m.path!.replace(/\.[^.]+$/, '');
          const ext = file.type.split('/')[1] ?? 'png';
          const fileName = `${base}-img-${Date.now().toString(36)}.${ext}`;
          await writeImage(fileName, bytes);
          if (!m.editor) return; // tab may have switched (and been detached) during the write
          const rel = `./${fileName.split(/[\\/]/).pop()}`;
          const pos = m.editor.getPosition();
          if (!pos) return;
          const md = `\n![image](${rel})\n`;
          m.editor!.executeEdits('paste-image', [
            { range: new Range(pos.lineNumber, 1, pos.lineNumber, 1), text: md },
          ]);
        })();
        return;
      }
    }
  }

  $effect(() => {
    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  });
</script>

<!-- no DOM output -->
```

- [ ] **Step 5: External-change prompt in the file-changed listener**

The Task 7 listener currently reloads a clean tab and only sets `tab.isExternal = true` for a dirty tab. Extend it so a dirty tab is prompted (spec: "prompts if it has unsaved edits"). Replace the Task 7 listener body's dirty/clean handling with:
```ts
      const tab = store.tabs.find((t) => t.path === e.payload.path);
      if (!tab) return;
      if (tab.dirty) {
        void (async () => {
          const reload = await ask(
            `${tab.path} changed on disk. Reload and discard your edits?`,
            { kind: 'warning', okLabel: 'Reload', cancelLabel: 'Keep edits' },
          );
          if (reload) {
            const fresh = await readFile(e.payload.path);
            tab.reload(fresh);
          } else {
            tab.isExternal = true;
          }
        })();
        return;
      }
      void readFile(e.payload.path)
        .then((fresh) => tab.setContent(fresh))
        .catch(() => {});
```
The `active` flag guard and the listener registration stay as Task 7 wrote them.

- [ ] **Step 6: Watch restored tabs**

In the restore `$effect`'s coordinator branch, the loop already does `const tab = await store.open(wt.path);` then sets `view`/`ratio`. Add `void watch(wt.path);` after `tab.ratio = wt.ratio;`. The `recent[0]` fallback uses `store.load`, which opens the file without watching, so add `void watch(session!.recent[0].path);` right after that `await store.load(...)` too. Concretely:
```ts
        if (entry?.tabs?.length) {
          for (const wt of entry.tabs) {
            try {
              const tab = await store.open(wt.path);
              tab.view = wt.view;
              tab.ratio = wt.ratio;
              void watch(wt.path);
            } catch { /* skip unreadable files */ }
          }
          ...
        } else if (session!.recent.length > 0) {
          await store.load([session!.recent[0].path]);
          void watch(session!.recent[0].path);
        }
```
`watch` is the Task 7 App-level helper (idempotent via the Rust early-return), so calling it again is safe.

- [ ] **Step 7: Mount ImagePaste and the unsaved-close guard in App**

In `src/App.svelte`:
- Add `import ImagePaste from './lib/ui/ImagePaste.svelte';`
- Inside the `{#if store.tabs.length > 0}` block (next to the TabBar/SplitView), add `<ImagePaste model={store.active} />`.
- Add the unsaved-close guard (one-time `$effect`):
```ts
$effect(() => {
  let active = true;
  void getCurrentWindow().onCloseRequested(async (event) => {
    if (!active) return;
    if (store.anyDirty()) {
      const ok = await ask('You have unsaved changes. Close anyway?', { kind: 'warning', okLabel: 'Close' });
      if (!ok) event.preventDefault();
    }
  });
  return () => { active = false; };
});
```

- [ ] **Step 8: Add an image reference to the sample doc**

Append to `samples/markdown-syntax.md`:
```md

## Image

![Sample](./sample.png)
```
(References a path that does not exist in this phase; the preview shows a broken image gracefully. Do not add a binary asset now.)

- [ ] **Step 9: Run check, test, and cargo check**

Run: `npm run check && npm run test && (cd src-tauri && cargo check)`
Expected: all pass including the new `reload` test. (Drag/drop, image paste, the close guard, and the external-change prompt need a display; human-verify.)

- [ ] **Step 10: Commit**

```bash
git add src/lib/ui/ImagePaste.svelte src/App.svelte src/lib/doc.ts src/lib/tabs/TabModel.svelte.ts src/lib/tabs/tabs.test.ts src-tauri/src/lib.rs samples/markdown-syntax.md
git commit -m "feat: drag and drop open, image paste, and unsaved-changes guards

Dropping a .md file on the window opens it as a tab. Pasting an image
into a named document writes it next to the file and inserts a markdown
image link at the cursor. Closing a window with unsaved changes asks
before proceeding. An external change to a dirty tab now prompts
(reload-and-discard or keep edits) instead of silently flagging, and
restored tabs are watched so the same behavior holds after a relaunch.
Add a sample image reference to the reference doc."
```

---

## Spec coverage (Phase 2)

- Tabs, multiple windows, session restore: Tasks 2, 4, 5, 6.
- Home view with recent files: Task 3.
- File watching, drag and drop open, image paste: Tasks 7, 8.
- Unsaved changes guards: Task 4 (close tab) and Task 8 (window close, external-change flag).

Deferred to later phases (not Phase 2): pinned tags (the spec's home view mentions "pinned tags"; the recent list is done, named tags come with the settings/theme phase), callouts/wikilinks/embeds, Mermaid, floating TOC, heading folding, Zen mode, content zoom, image lightbox, full theme system, VS Code theme import, custom CSS, settings UI, HTML export/PDF, Vim mode, formatting toolbar, quick open, command palette, rich paste, self update, and packaging CI.

## Human-verify list (real display, after `npm run tauri dev`)

1. Open two files; both appear as tabs; clicking a tab switches and preserves each document's cursor and scroll; the dirty dot shows on edited tabs.
2. Close a dirty tab; a "Discard unsaved changes" prompt appears; cancel keeps it, confirm closes it.
3. With no tabs, the home view shows recent files; clicking one reopens it; "New file" creates an Untitled tab; "Open file..." opens the native dialog.
4. Relaunch the app; the previously open tabs (and active tab) are restored.
5. Click "Window" on a named tab; a new window opens with that document; the tab is removed from the first window; close one window and relaunch, and both windows' tab sets restore.
6. Edit a file in an external editor while open in Downbeat; a clean tab reloads automatically; a dirty tab is flagged (isExternal) without clobbering edits.
7. Drag a `.md` file from the file manager onto the window; it opens as a tab.
8. Copy an image and paste into a named document; a file is written next to the document and a `![image](...)` line is inserted at the cursor.
9. Close the window with unsaved changes; a prompt appears; cancel keeps the window open.
10. Both light and dark themes look correct on the tab bar, home view, and toolbar.
