# Downbeat Phase 4 (Ship: UI Alignment + Themes/Settings/Export) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the UI match the reference design (icon buttons, a native menu bar, a status bar pinned to the bottom of the window, and a proper home "page" with Welcome + Open/New + recent files), then layer on the planned Phase 4 feature work: a real theme system, a settings UI, HTML/PDF export, Vim mode, a formatting toolbar, quick-open + command palette, and rich-text paste. (The spellcheck toggle from the original design is DROPPED, not implemented: the preview is a static non-editable div so a `spellcheck` attribute has no visible effect, Monaco 0.57 exposes no spellcheck option, and making the preview contenteditable would break scroll sync / TOC / folding / click handlers.)

**Architecture:** The app is a single Svelte SPA in a flex-column `#app` (Toolbar → TabBar → content → StatusBar). Phase 4 keeps that structure but: (a) introduces a small inline-SVG icon module so chrome uses icons instead of text labels; (b) adds a horizontal native-style menu bar (File/Edit/View/Help) so file operations live in a menu rather than a row of buttons; (c) makes the status bar a true bottom-docked flex child; (d) restyles the home view into a centered "page". Theming moves from a binary light/dark to a set of named themes expressed as CSS custom-property maps, with a follow-system option, and the Monaco theme is derived from the same source so editor and preview match. Export reuses the existing `renderMarkdown` pipeline (which already inlines shiki, KaTeX, and Mermaid SVG) and wraps the result in a standalone HTML document.

**Tech Stack:** Tauri 2 (Rust), Svelte 5 runes, Vite 8, Monaco 0.57 (+ `monaco-vim` new), existing remark/rehype stack, shiki 4, KaTeX, Mermaid, `@tauri-apps/plugin-store` (settings), `@tauri-apps/plugin-dialog` (save/export pickers), `hast-util-from-html` (rich paste, already a dep).

## Scope note

"Self-update and packaging with CI" (NSIS/DMG/AppImage, GitHub Actions) is **deferred to a later phase**: it is cross-platform build infrastructure that cannot be verified in this headless WSL2 environment, and it is where the deferred Content-Security-Policy work lands. Everything else in the design's "Phase 4, ship" list is in scope.

## Global Constraints

- Project name is **Downbeat**. Never write the name of the benchmark/reference app that inspired the design in code, docs, comments, commit messages, or UI copy.
- Conventional commits (`feat:`, `fix:`, `chore:`, `test:`, `docs:`, `refactor:`), subject plus a 2-3 line body. **Never include a `Co-Authored-By:` trailer or any co-author trailer.**
- Svelte 5 runes only. New `.svelte` components use `$props<{...}>()`. Runes in plain TS need `.svelte.ts`.
- All UI must work in both `light` and `dark` (and, after Task 5, any custom theme) via the existing CSS variables in `src/app.css`.
- Verify APIs against the on-disk `node_modules` / `src-tauri` sources before use (web search is broken in this environment).
- No `git add -A` or `git add .` (an untracked `.omc/` directory must never be committed). Always add explicit paths.
- Machine verification: `npm run check` (0 errors AND 0 warnings), `npm run test`, `npm run build`, `cargo check`. GUI behavior (menu open/close, palette, paste, theme switching) goes on a human-verify list.
- Pure logic (theme CSS-var generation, HTML export assembly, recent-list sorting, palette scoring) is TDD'd red-before-green; UI is gated by check + test.

## Interfaces (whole phase)

- Icon system (`src/lib/ui/icons.ts`, new): `export function icon(name: IconName): string` returning an inline `<svg>` string, and `export type IconName = 'file-plus' | 'folder' | 'save' | 'save-all' | 'export' | 'print' | 'zoom-in' | 'zoom-out' | 'search' | 'moon' | 'sun' | 'list-tree' | 'panel' | 'close' | 'chevron-down' | 'bold' | 'italic' | 'heading' | 'link' | 'table' | 'code' | 'list' | 'check' | 'info'`. Used in templates as `{@html icon('save')}`. No new dependency.
- Theme system: a `Theme` model. `src/lib/theme/themes.ts` (new): `export interface ThemePreset { id: string; name: string; monaco: string; vars: Record<string, string>; }` and `export const PRESETS: ThemePreset[]` (light, dark) plus `export function systemTheme(): 'light' | 'dark'` (defensive under node) and `export function resolveTheme(id: ThemeId | 'system'): ThemePreset`. `src/lib/theme/store.ts` generalizes: `loadTheme(): Promise<ThemeId | 'system' | null>`, `saveTheme(id: ThemeId | 'system')`. The resolved base (`'light' | 'dark'`) is applied by writing the preset's CSS vars on the document root (an App effect) and passing the base to the existing `setEditorTheme` (generalized in place to accept any `EditorTheme`, falling back to a builtin for unknown ids). The View menu gains a "Theme: system" item.
- Settings (`src/lib/theme/settings.ts` new store + `src/lib/ui/Settings.svelte` new panel): a settings object persisted to `settings.json` (existing store) under a new `settings` key; UI is a modal/panel toggled from the menu and the toolbar.
- Export (`src/lib/export/exportHtml.ts` new): `export async function toStandaloneHtml(text: string, theme: EditorTheme, customCss?: string): Promise<string>` returning a full `<!doctype html>` document with the preview CSS, KaTeX CSS, the rendered body, and inlined Mermaid SVGs; and `src/lib/export/print.ts`: `export function printToPdf()` triggering the webview print. Wired into the File menu and `Ctrl+Shift+E`.
- Menu bar (`src/lib/ui/MenuBar.svelte` new): replaces the left action-button cluster in Toolbar. Props are the existing `onOpen/onSave/onSaveAs/onNew/onNewWindow` plus `onExportHtml/onExportPdf`.
- Quick open + command palette (`src/lib/ui/QuickOpen.svelte`, `src/lib/ui/CommandPalette.svelte` new): a shared fuzzy overlay; quick open lists recent files, the palette lists commands. Wired to `Ctrl+P` / `Ctrl+Shift+P` in `App.svelte onKeyDown`.
- Formatting actions (`src/lib/editor/actions.ts` new): `export function surroundSelection(editor, before, after)`, `export function toggleLinePrefix(editor, prefix)`, etc. Wired to toolbar icon buttons.
- Rich paste: extend `src/lib/ui/ImagePaste.svelte` to also read `text/html` from the clipboard, convert to Markdown, and insert. (Spellcheck was dropped: see the Scope note at the top of the file.)

## File map

- `src/lib/ui/icons.ts` (new) — Task 1
- `src/lib/ui/StatusBar.svelte`, `src/app.css` (status bar pin) — Task 2
- `src/lib/ui/HomeView.svelte` (new "page" layout) — Task 3
- `src/lib/ui/MenuBar.svelte` (new), `src/lib/ui/Toolbar.svelte` (rework) — Task 4
- `src/lib/theme/themes.ts` (new), `src/lib/theme/store.ts`, `src/lib/editor/monacoSetup.ts`, `src/App.svelte`, `src/lib/ui/MenuBar.svelte` — Task 5
- `src/lib/theme/settings.ts` (new), `src/lib/theme/settings.test.ts` (new), `src/lib/ui/Settings.svelte` (new), `src/App.svelte`, `src/lib/ui/SplitView.svelte` (customCss preview prop) — Task 6
- `src/lib/export/exportHtml.ts` (new), `src/lib/export/print.ts` (new), `src/App.svelte`, `src/lib/ui/MenuBar.svelte` — Task 7
- `src/lib/editor/monacoSetup.ts`, `src/lib/editor/actions.ts` (new), `src/lib/ui/Toolbar.svelte`, `package.json` — Tasks 8-9
- `src/lib/ui/QuickOpen.svelte` (new), `src/lib/ui/CommandPalette.svelte` (new), `src/App.svelte` — Task 10
- `src/lib/preview/htmlToMarkdown.ts` (new), `src/lib/preview/htmlToMarkdown.test.ts` (new), `src/lib/ui/ImagePaste.svelte` — Task 11

---

### Task 1: Icon system

**Files:**
- Create: `src/lib/ui/icons.ts`
- Create: `src/lib/ui/icons.test.ts`

**Interfaces:**
- Produces: `icon(name: IconName): string` (inline SVG string) and the `IconName` union.

- [ ] **Step 1: Create the icon module**

Create `src/lib/ui/icons.ts`. Each icon is a 16×16 inline SVG using `currentColor` for stroke/fill (so it inherits the button's text color) and `stroke-width` ~1.5. Keep them simple and consistent (a single stroke style). Use recognizable, standard paths (lucide-style) for: `file-plus` (file with a +), `folder`, `save` (floppy disk), `save-all`, `export` (box with up arrow), `print` (printer), `zoom-in` / `zoom-out` (magnifier with +/-), `search` (magnifier), `moon` / `sun` (theme), `list-tree`, `panel` (sidebar), `close` (x), `chevron-down`, `bold` (B), `italic` (I), `heading` (H), `link` (chain), `table` (grid), `code` (`</>`), `list` (bullets), `check`, `info` (i in circle).

Shape:
```ts
export type IconName = 'file-plus' | 'folder' | 'save' | 'save-all' | 'export' | 'print'
  | 'zoom-in' | 'zoom-out' | 'search' | 'moon' | 'sun' | 'list-tree' | 'panel'
  | 'close' | 'chevron-down' | 'bold' | 'italic' | 'heading' | 'link' | 'table'
  | 'code' | 'list' | 'check' | 'info';

const PATHS: Record<IconName, string> = {
  // e.g.
  // 'close': '<path d="M4 4l8 8M12 4l-8 8"/>',
  ...
};

export function icon(name: IconName): string {
  return `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;
}
```
(For filled glyphs like bold/italic/heading where a stroke won't read well, you may inline a `<text>` or a filled `<path>`; keep the wrapper `<svg>` identical so sizing/color stay consistent.)

- [ ] **Step 2: Add a tiny render test**

Create `src/lib/ui/icons.test.ts`:
```ts
import { test, expect } from 'vitest';
import { icon, type IconName } from './icons';

const names: IconName[] = ['file-plus','folder','save','save-all','export','print','zoom-in','zoom-out','search','moon','sun','list-tree','panel','close','chevron-down','bold','italic','heading','link','table','code','list','check','info'];

test('every icon name renders a closed, sized svg using currentColor', () => {
  for (const n of names) {
    const svg = icon(n);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('viewBox="0 0 16 16"');
    expect(svg).toContain('currentColor');
    expect(svg.endsWith('</svg>')).toBe(true);
    expect(svg).toMatch(/<path|<text|<circle/);
  }
});
```

- [ ] **Step 3: Run check and test**

Run: `npm run check && npx vitest run src/lib/ui/icons.test.ts`
Expected: check 0/0; the icons test passes (proves every name is implemented).

- [ ] **Step 4: Commit**

```bash
git add src/lib/ui/icons.ts src/lib/ui/icons.test.ts
git commit -m "feat: add an inline SVG icon module for the chrome

A single icon() helper returns 16px currentColor SVGs so the toolbar,
menu, and status bar can use icons instead of text labels. currentColor
means each icon inherits its button's theme text color automatically."
```

---

### Task 2: Pin the status bar to the bottom of the window

**Files:**
- Modify: `src/lib/ui/StatusBar.svelte`
- Modify: `src/app.css`

**Interfaces:**
- Consumes: the `#app` flex column (app.css:20).
- Produces: a status bar that always occupies the bottom edge of the window, with a single-line (non-wrapping) layout.

- [ ] **Step 1: Make the status bar a fixed-height, non-growing bottom bar**

In `src/lib/ui/StatusBar.svelte`'s `<style>`, change `.status` so it cannot grow with its content, cannot shrink, and cannot wrap, and give it `flex: 0 0 auto` (natural height, never compressed). The content pane above it has `flex: 1` and absorbs all spare height, which is what pins the bar to the bottom. (Do NOT use `flex: 1 0 auto`: `flex-grow: 1` would make the bar split spare vertical space with the content pane and balloon.) Concretely update the rule to include:
```css
.status {
  display: flex; align-items: center; gap: 16px;
  flex: 0 0 auto;                /* fixed natural height; content pane above absorbs spare height */
  flex-wrap: nowrap;
  min-width: 0;
  padding: 3px 12px; border-top: 1px solid var(--border, #d0d7de);
  background: var(--status-bg, #f6f8fa); font-size: 12px; color: var(--muted, #656d76);
}
```
Keep the existing `:global(html[data-theme='dark']) .status` and `.spacer { flex: 1; }` and `.dirty` rules. Add `white-space: nowrap;` to `.item` so labels don't wrap.

- [ ] **Step 2: Ensure the content pane (not the status bar) absorbs spare height**

In `src/app.css`, the `#app` is `display:flex; flex-direction:column; height:100%`. The middle content (SplitView `.container` or HomeView `.home`) already uses `flex: 1`. Confirm nothing between Toolbar and StatusBar forces the status bar up; if SplitView's root `.container` does not have `flex: 1`, add it there (it already does per SplitView.svelte `.container { flex: 1; }`). No change expected; verify by reading SplitView.svelte's `<style>`.

- [ ] **Step 3: Run check (UI change, no new logic)**

Run: `npm run check && npm run test`
Expected: check 0/0; test count unchanged.

- [ ] **Step 4: Commit**

```bash
git add src/lib/ui/StatusBar.svelte src/app.css
git commit -m "fix: dock the status bar to the bottom of the window

The status bar is the last child of the #app flex column but could sit
above the content when the pane did not fill the height. Give it
flex: 0 0 auto and nowrap so it always occupies the bottom edge and its
labels never wrap."
```

**human-verify:** resize the window small and tall; the status bar stays on the very bottom row in both, and the editor/preview scroll area fills the space above it.

---

### Task 3: Home "page"

**Files:**
- Modify: `src/lib/ui/HomeView.svelte`

**Interfaces:**
- Consumes: existing props `recent: RecentEntry[]`, `onOpen(path)`, `onPick()`, `onNew()`.
- Produces: a centered home "page" with a Welcome heading, primary Open file / New file actions (with icons), and a recent-files list below.

- [ ] **Step 1: Restyle HomeView into a page**

Rewrite the template and style of `src/lib/ui/HomeView.svelte` (keep the props and the `name(p)` helper). Layout: a vertically centered column, max-width ~640px:
- A "Welcome to Downbeat" heading (h1) and a one-line subtitle (muted) like "Open a file or start a new one."
- A row of two prominent buttons: **Open file** (primary, icon `folder`) and **New file** (icon `file-plus`). Use `{@html icon('folder')}` inside the button before the label.
- Below, when `recent.length > 0`: a small "Recent files" label (uppercase, muted) and a bordered list; each row shows an icon, the file name (bold-ish), and the full path (muted, ellipsized). Clicking a row calls `onOpen(r.path)`.
- Buttons use `currentColor` icons at 16px and match the toolbar button styling (border, radius 6, hover).

Keep it accessible: rows are `<button>`s with `title={r.path}`; the list is `role="list"`/`role="listitem"` or a `ul`.

- [ ] **Step 2: Run check**

Run: `npm run check && npm run test`
Expected: check 0/0.

- [ ] **Step 3: Commit**

```bash
git add src/lib/ui/HomeView.svelte
git commit -m "feat: make the home view a proper welcome page

Center a Welcome heading with a subtitle, prominent Open/New file
actions with icons, and a recent-files list beneath, matching the
reference app's landing page."
```

**human-verify:** with no tabs open, the home page shows the Welcome heading, two icon buttons, and the recent list; clicking a recent row opens it.

---

### Task 4: Menu bar + icon toolbar

**Files:**
- Create: `src/lib/ui/MenuBar.svelte`
- Modify: `src/lib/ui/Toolbar.svelte`
- Modify: `src/App.svelte`

**Interfaces:**
- `MenuBar` props: `onNew`, `onOpen`, `onSave`, `onSaveAs`, `onNewWindow`, `onExportHtml`, `onExportPdf` (all `() => void`), `dirty: boolean`, `hasTab: boolean`, plus the Edit/View handlers and state listed in Step 1.
- `Toolbar` keeps its right-hand cluster (view-mode group, theme, zoom, zen, toc) but the left action buttons (New/Open/Save/Save As/Window) move into the menu bar; those buttons gain icons.
- `App.svelte` renders `<MenuBar .../>` above the toolbar and passes the export handlers.

- [ ] **Step 1: Build the MenuBar component**

Create `src/lib/ui/MenuBar.svelte`. A horizontal bar (same height/background as the toolbar, or slightly distinct) with top-level menus **File**, **Edit**, **View**, **Help**. Each is a `<button>` (label + `chevron-down` icon) that toggles a dropdown `<div class="menu">` of items. Behavior:
- Clicking a menu button opens its dropdown and closes any other open one (track `openMenu: string | null` in local `$state`).
- Clicking an item runs its handler and closes the dropdown.
- Clicking outside (a document `click` listener added in `$effect`, removed in cleanup) or pressing `Escape` closes the open dropdown.
- Items render an icon + label + (optional) keyboard shortcut hint on the right.
- Disabled items (Save when not dirty, Save As / New Window when no tab, Export when no tab) are `disabled` and dimmed.

Menu contents:
- **File:** New file (Ctrl+N), Open... (Ctrl+O), Save (Ctrl+S, disabled unless dirty), Save As... (disabled unless tab), separator, Export as HTML... (Ctrl+Shift+E, disabled unless tab), Print / Save as PDF... (disabled unless tab), separator, New window (disabled unless tab).
- **Edit:** Zoom in (Ctrl++), Zoom out (Ctrl+-), Reset zoom (Ctrl+0). (Wired to the existing zoom handlers passed in as `onZoomIn/onZoomOut/onResetZoom`.)
- **View:** mode items (Editor / Split / Preview — radio-style, check the active one), separator, Table of contents (toggle, check when on), Zen mode (toggle, check when on), separator, Theme: light / dark (check the current), separator, Settings...
- **Help:** About Downbeat (a small info panel or `ask` neutral dialog).

Props (all `() => void` unless noted): `onNew, onOpen, onSave, onSaveAs, onNewWindow, onExportHtml, onExportPdf, onZoomIn, onZoomOut, onResetZoom, onView: (v) => void, onToggleToc, onZen, onTheme: (t) => void, onSettings: () => void`, and state `dirty, hasTab, activeView: ViewMode | null, showToc: boolean, zen: boolean, theme: EditorTheme`.

Style: `.menubar` a flex row, `.menu-btn` a text button, `.menu` an absolutely-positioned dropdown (white/dark bg per theme var, border, shadow, border-radius 6, min-width 220px), `.menu-item` a full-width flex row (icon + label + spacer + shortcut) with hover; `.sep` a 1px divider. Use `:global(html[data-theme='dark'])` for the dark dropdown bg. Keep z-index above the content. A11y: menu buttons `aria-haspopup="true"`/`aria-expanded`, the dropdown `role="menu"`, items `role="menuitem"` (the project gate is 0/0 including a11y warnings).

- [ ] **Step 2: Rework the Toolbar**

In `src/lib/ui/Toolbar.svelte`, remove the left cluster buttons (New/Open/Save/Save As/Window) and their now-unused props, and add icons to the remaining right-hand controls: theme button gets `{@html icon(theme === 'dark' ? 'sun' : 'moon')}`, zoom `-`/`+` get `zoom-out`/`zoom-in`, the toc button gets `panel`, zen gets `list-tree`. Keep the document title in the center and the view-mode buttons as text (they read clearly). The toolbar now shows: [document title] ... [view-mode group] [theme] [zoom -/%/+] [zen] [toc].

- [ ] **Step 3: Wire App.svelte**

In `src/App.svelte`, render `<MenuBar .../>` just above `<Toolbar .../>` (both always present). Pass the File/Edit/View/Help handlers, reusing the existing `doOpen/doSave/doSaveAs/onNewWindow/setZoom/...` functions. The export handlers (`onExportHtml`, `onExportPdf`) are no-ops for now (`() => {}`); Task 7 replaces them with the real `exportHtml()`/`exportPdf()`. Pass `onSettings` to open the settings panel (state added in Task 6; for now a `() => {}` placeholder).

- [ ] **Step 4: Run check and test**

Run: `npm run check && npm run test`
Expected: check 0/0 (watch a11y warnings; the `role`/`aria` attributes above keep it clean).

- [ ] **Step 5: Commit**

```bash
git add src/lib/ui/MenuBar.svelte src/lib/ui/Toolbar.svelte src/App.svelte
git commit -m "feat: add a menu bar and switch the toolbar to icons

File operations move from a row of buttons into a native-style
File/Edit/View/Help menu bar; the toolbar keeps its right-hand controls
(view mode, theme, zoom, zen, toc) now with icons. Export and settings
menu items are wired to handlers that later tasks implement."
```

**human-verify:** open the File menu and confirm New/Open/Save/Save As/Export/Print/New window work (or are correctly disabled); the dropdown closes on outside click and Escape; the toolbar's remaining buttons show icons and still function; light + dark dropdowns look right.

---

### Task 5: Theme system (named themes, follow-system, Monaco match)

**Files:**
- Create: `src/lib/theme/themes.ts`
- Create: `src/lib/theme/themes.test.ts`
- Modify: `src/lib/theme/store.ts`
- Modify: `src/lib/editor/monacoSetup.ts`
- Modify: `src/App.svelte`
- Modify: `src/lib/ui/MenuBar.svelte` (View menu gains a third theme item, "Theme: system"; its `theme` prop now carries the PREFERENCE — `'light' | 'dark' | 'system'` — so the right radio is checked, and `onTheme` sets the preference. `Toolbar` needs no change: it keeps receiving the resolved base and toggles to an explicit theme.)
- (NO changes to `src/lib/preview/shiki.ts`, `src/lib/preview/pipeline.ts`, or `src/app.css` — the static `:root`/`[data-theme]` CSS is the fallback for the two builtins; runtime vars are written by the App effect. `PreviewTheme` stays binary; the App passes the resolved base to it.)

**Interfaces:**
- `themes.ts`: `export type ThemeId = 'light' | 'dark' | string;` `export interface ThemePreset { id: string; name: string; monaco: string; vars: Record<string, string>; }` `export const PRESETS: ThemePreset[]` (light, dark); `export function resolveTheme(id: ThemeId | 'system'): ThemePreset`; `export function systemTheme(): 'light' | 'dark'`.
- `store.ts`: `loadTheme(): Promise<ThemeId | 'system' | null>`; `saveTheme(id: ThemeId | 'system')`.
- `monacoSetup.ts`: `export type EditorTheme = 'light' | 'dark' | string;` the existing `export function setEditorTheme(theme: EditorTheme)` is generalized in place (do NOT add a new `setMonacoTheme` function): builtin `'light'` → `setTheme('vs')`, `'dark'` → `setTheme('vs-dark')`, any other id → fall back to the closest builtin (a custom theme's own Monaco token theme is a later concern). Callers (SplitView's theme effect, the tabs.test.ts mock) are updated to the new type.
- `shiki.ts` / `pipeline.ts`: NO signature changes. `PreviewTheme` stays `'light' | 'dark'`; `THEME_MAP` and the shiki theme set stay as-is. The app passes the RESOLVED base (`resolved.id`, always `'light'`/`'dark'` since the only presets are light/dark) to `renderMarkdown` and the editor — a future custom theme would map to its closest bundled shiki theme at that boundary. Full shiki-theme-from-preset is explicitly a later concern; note it in the commit body.

- [ ] **Step 1: Write the failing test (theme → CSS vars + resolution)**

Create `src/lib/theme/themes.test.ts`:
```ts
import { test, expect } from 'vitest';
import { PRESETS, resolveTheme } from './themes';

test('every preset defines the core chrome vars', () => {
  const required = ['--border','--toolbar-bg','--status-bg','--muted'];
  for (const p of PRESETS) {
    for (const v of required) expect(p.vars, `${p.id} missing ${v}`).toHaveProperty(v);
    expect(p.id).toBeTruthy();
    expect(p.monaco).toBeTruthy();
  }
});

test('resolveTheme maps known ids, resolves system, and falls back to light', () => {
  expect(resolveTheme('light').id).toBe('light');
  expect(resolveTheme('dark').id).toBe('dark');
  expect(['light','dark']).toContain(resolveTheme('system').id);
  expect(['light','dark']).toContain(resolveTheme('does-not-exist').id);
});
```
Run `npx vitest run src/lib/theme/themes.test.ts` → RED (module missing).

- [ ] **Step 2: Implement themes.ts**

Create `src/lib/theme/themes.ts`. `PRESETS` = light and dark, where `vars` are exactly the values currently in `src/app.css` `:root` and `html[data-theme='dark']` (and the callout vars — include them too so a custom theme carries callout colors; the light preset gets the `:root` values, the dark preset the `html[data-theme='dark']` values). Each preset's `monaco` is `'vs'` / `'vs-dark'`. `systemTheme()` returns `'dark'` if `matchMedia('(prefers-color-scheme: dark)').matches` else `'light'` — but it MUST be defensive: `vitest` runs in the `node` environment (no `window`/`matchMedia`), so guard with `typeof window !== 'undefined' && window.matchMedia?.(...)?.matches` and return `'light'` when unavailable (the brief's test calls `resolveTheme('system')` and must pass in node). `resolveTheme(id)`: if `'system'` → `PRESETS.find(p => p.id === systemTheme())`; else find by id; else fall back to light.

- [ ] **Step 3: Generalize the store**

In `src/lib/theme/store.ts`, change `loadTheme` to accept any stored string (validate it's a known preset id or `'system'`; otherwise `null`), and `saveTheme(id: ThemeId | 'system')`. Keep the `settings` store name and `theme` key.

- [ ] **Step 4: Apply the theme as CSS variables in App.svelte**

In `src/App.svelte`, track the stored preference (`theme: ThemeId | 'system'` = `'system'` default). Track the resolved BASE as `$state` (a `'light' | 'dark'` string) so the UI reacts: derive it as `theme === 'system' ? systemBase : theme` where `systemBase` is a `$state` initialized from `systemTheme()`. An `$effect` on the resolved base: (a) writes each `vars` entry of `resolveTheme(resolvedBase)` to `document.documentElement.style` (so a custom theme's vars would override the static rules), (b) sets `document.documentElement.dataset.theme` to the resolved base (so existing `:global(html[data-theme='dark'])` overrides keep working). On mount, add a `matchMedia('(prefers-color-scheme: dark)')` `change` listener (in an `$effect` with cleanup) that updates `systemBase` so `system` follows the OS live; replace the current `matchMedia` default-initialization and the old loadTheme effect with: load the saved preference once, defaulting to `'system'`. Pass the resolved base down as the `theme` prop to `SplitView` (it feeds `renderMarkdown`, the editor theme via its existing `setEditorTheme` effect, and the mermaid theme), `Toolbar`, and `MenuBar`. The `MenuBar` `theme` prop now carries the PREFERENCE (so its View-menu light/dark/system radios check correctly) and `onTheme` sets the preference. Add a third View-menu theme item, "Theme: system" (icon `panel` or reuse `moon`/`sun` — pick one and note it), checked when the preference is `'system'`, alongside the existing "Theme: light"/"Theme: dark" items (update `MenuBar.svelte`'s `theme` prop type to `EditorTheme | 'system'` and add the item; keep the existing two items' `onTheme('light')`/`onTheme('dark')` behavior).

- [ ] **Step 5: Generalize monaco theme + shiki mapping**

`monacoSetup.ts`: `EditorTheme = 'light' | 'dark' | string`. Generalize the EXISTING `setEditorTheme(theme)` in place (no new function, no `defineTheme` in this task): `'light'` → `setTheme('vs')`, `'dark'` → `setTheme('vs-dark')`, any other id → fall back to `'vs-dark'` (closest builtin for a dark-leaning custom theme). Keep `createEditor(container, theme)` working by routing its `theme` arg through the same mapping. Update the one non-test caller (`src/lib/ui/SplitView.svelte` line 148 effect) and the `tabs.test.ts` mock if the type change requires it (it is a `vi.fn()`, so likely no change needed). `shiki.ts`/`pipeline.ts`: unchanged (see Interfaces). The App passes the resolved base id everywhere it previously passed the binary theme.

- [ ] **Step 6: Run check, test, build**

Run: `npm run check && npm run test && npm run build`
Expected: check 0/0, themes test green (existing counts + new), build ok.

- [ ] **Step 7: Commit**

```bash
git add src/lib/theme/themes.ts src/lib/theme/themes.test.ts src/lib/theme/store.ts src/lib/editor/monacoSetup.ts src/App.svelte src/lib/ui/MenuBar.svelte
git commit -m "feat: add a theme system with named themes and follow-system

Themes are named presets expressed as CSS custom-property maps, applied
to the document root; the Monaco theme is derived from the same preset so
editor and preview stay in sync. Adds a follow-system option that tracks
the OS color scheme live (with a View-menu Theme: system item). Light and
dark remain the default presets; a custom preset's shiki/Monaco token
themes are a later increment."
```

**human-verify:** toggle light/dark (menu or toolbar) and confirm chrome, preview, and the Monaco editor all switch; set follow-system and confirm it matches the OS and updates on OS change; the editor's token colors remain correct in both.

---

### Task 6: Settings store + settings UI

**Files:**
- Create: `src/lib/theme/settings.ts`
- Create: `src/lib/theme/settings.test.ts`
- Create: `src/lib/ui/Settings.svelte`
- Modify: `src/App.svelte`
- Modify: `src/lib/ui/SplitView.svelte` (new `customCss` prop, applied to the preview element)

**Interfaces:**
- `settings.ts`: `export interface AppSettings { vim: boolean; wordWrap: boolean; autosave: boolean; customCss: string; theme: ThemeId | 'system'; zoom: number; }` `export const DEFAULT_SETTINGS: AppSettings`; `export function normalizeSettings(raw: unknown): AppSettings` (pure, tested); `export async function loadSettings(): Promise<AppSettings>`; `export async function saveSettings(s: AppSettings): Promise<void>`. Persisted to the existing `settings` store under a new `settings` key (the `theme`/`zoom` keys remain for back-compat; `settings` is the source of truth going forward).
- `Settings.svelte` props: `open: boolean`, `settings: AppSettings`, `onUpdate: (s: AppSettings) => void`, `onClose: () => void`.

- [ ] **Step 1: Write the failing normalize test**

Create `src/lib/theme/settings.ts` with `DEFAULT_SETTINGS` (vim:false, wordWrap:true, autosave:true, customCss:'', theme:'system', zoom:1) and a pure `normalizeSettings(raw: unknown): AppSettings` that merges a partial over defaults and clamps zoom to [0.8, 1.6]. `loadSettings` = `normalizeSettings(await get('settings'))`; `saveSettings` sets the `settings` key. Create `src/lib/theme/settings.test.ts`:
```ts
import { test, expect } from 'vitest';
import { DEFAULT_SETTINGS, normalizeSettings } from './settings';

test('normalizeSettings fills missing keys with defaults', () => {
  expect(normalizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
  expect(normalizeSettings({ vim: true })).toMatchObject({ ...DEFAULT_SETTINGS, vim: true });
});

test('normalizeSettings clamps zoom into range and ignores bad types', () => {
  expect(normalizeSettings({ zoom: 99 }).zoom).toBe(1.6);
  expect(normalizeSettings({ zoom: -1 }).zoom).toBe(0.8);
  expect(normalizeSettings({ vim: 'nope' as unknown as boolean }).vim).toBe(false);
});
```
Run → RED, then implement to GREEN.

- [ ] **Step 2: Build the Settings panel**

Create `src/lib/ui/Settings.svelte`: a modal overlay (fixed, dimmed backdrop) with a centered card listing, grouped:
- **Appearance:** theme (options for light/dark/system), zoom display.
- **Editor:** Vim mode (checkbox), Word wrap (checkbox).
- **Behavior:** Autosave (checkbox).
- **Preview:** Custom CSS (a `<textarea>`).
Each control calls `onUpdate({...settings, key: value})` on change. The backdrop click and `Escape` call `onClose`. Accessible: `role="dialog"`, focus the first control on open, `aria-label`s; close via a real `<button>` (Lightbox pattern) so the a11y gate stays 0/0.

- [ ] **Step 3: Wire into App.svelte**

Add `showSettings = $state(false)`, `settings = $state(DEFAULT_SETTINGS)`. Load once on mount (read the settings object). On load, SEED the existing Task 5 state from the settings object so there is one source of truth: set the theme preference (`theme = settings.theme`) and `contentZoom = settings.zoom` (then persist via the existing saveTheme/saveZoom is optional since settings is now canonical). An `$effect` applies editor-affecting settings to the active editor: `wordWrap` via `updateOptions({ wordWrap: settings.wordWrap ? 'on' : 'off' })` (mirrors the zoom effect pattern — read `settings.wordWrap` and `store.active?.editor`, apply on change and on tab adoption). **Vim:** store the value only for now — Task 8 wires `settings.vim` to the editor; do NOT import monaco-vim in this task. **Autosave:** a `$state` save timer (reuse the existing 400ms `scheduleSessionSave` debounce pattern) that, when `settings.autosave` is on, auto-saves a dirty active tab periodically (e.g. a 20s interval effect that calls `doSave()` if `dirty && settings.autosave` and the tab has a path); keep it minimal and note it is best-effort. **Custom CSS:** pass `customCss={settings.customCss}` to `SplitView` (new prop); an effect in SplitView sets a `<style>` (or a bound element's) with the custom CSS so the preview reflects it. The View menu's "Settings..." (Task 4) sets `showSettings = true`. On any `onUpdate`, set `settings = s` and `saveSettings(s)` (immediate is fine); if the update changed `theme` or `zoom`, also seed the Task 5 state so they apply immediately.

- [ ] **Step 4: Run check, test, build**

Run: `npm run check && npm run test && npm run build`
Expected: check 0/0, settings test green, build ok.

- [ ] **Step 5: Commit**

```bash
git add src/lib/theme/settings.ts src/lib/theme/settings.test.ts src/lib/ui/Settings.svelte src/App.svelte src/lib/ui/SplitView.svelte
git commit -m "feat: add a settings store and settings panel

A single AppSettings object (vim, word wrap, autosave,
custom CSS, theme, zoom) is persisted to the settings store and edited
through a modal panel reachable from the menu. Word wrap applies to the
active editor; custom CSS styles the preview; vim is stored for Task 8.
The panel is a role=dialog with backdrop/Escape
close and focus on open."
```

**human-verify:** open Settings from the menu; toggle a value and confirm it applies (e.g. word wrap) and persists across relaunch; the panel closes on backdrop click and Escape; it looks right in light and dark.

---

### Task 7: Export (standalone HTML + print to PDF)

**Files:**
- Create: `src/lib/export/exportHtml.ts`
- Create: `src/lib/export/exportHtml.test.ts`
- Create: `src/lib/export/print.ts`
- Modify: `src/App.svelte`
- (NO changes to `src/lib/ui/MenuBar.svelte` — it already declares the `onExportHtml`/`onExportPdf` props and renders both File-menu items with `disabled: !hasTab` (MenuBar.svelte:83-84); App.svelte just passes `() => {}` no-ops in today, which this task replaces with real handlers. App already passes `hasTab` to MenuBar (App.svelte:423).)

**Interfaces:**
- `exportHtml.ts`: `export async function toStandaloneHtml(text: string, theme: 'light' | 'dark', customCss?: string): Promise<string>` — returns a full `<!doctype html><html>...` document. The `<head>` inlines the app CSS (the theme variable definitions), the preview CSS, the KaTeX CSS, base reset styles, and (optionally) the user's custom CSS; the `<body>` is the output of `renderMarkdown(text, { theme })`. Because shiki emits inline styles and Mermaid renders to inline SVG, the document is self-contained/offline. (The app CSS is required, not optional: `preview.css` reads `--callout-*` with no fallback and `--border`/`--muted`, all defined only in `app.css`; without them callouts render colorless and dark exports show light chrome.)
- `print.ts`: `export function printToPdf()` — triggers the webview print (Tauri `getCurrentWindow().print()`).
- `App.svelte`: `async function exportHtml()` (renders the active tab to a string, then uses the existing `pickSavePath` + `writeFile` to save a `.html` file) and `async function exportPdf()` (sets the print title and calls `printToPdf()`).

- [ ] **Step 1: Write the failing test (HTML assembly)**

Create `src/lib/export/exportHtml.test.ts`. Mock the heavy pipeline so the test is fast and deterministic: `vi.mock('../preview/pipeline', () => ({ renderMarkdown: async (t: string) => `<p>${t}</p>` }))`. Then:
```ts
import { test, expect, vi } from 'vitest';
import { toStandaloneHtml } from './exportHtml';

test('produces a full standalone document with inlined CSS and the rendered body', async () => {
  const html = await toStandaloneHtml('hello', 'light', 'body{color:red}');
  expect(html).toMatch(/^<!doctype html>/i);
  expect(html).toContain('<head>');
  expect(html).toContain('<style>');
  expect(html).toContain('body{color:red}');
  expect(html).toContain('<p>hello</p>');
  expect(html).toContain('</html>');
});
```
Run `npx vitest run src/lib/export/exportHtml.test.ts` → RED.

- [ ] **Step 2: Implement toStandaloneHtml**

Create `src/lib/export/exportHtml.ts`. Build the document: doctype + `<html lang="en" data-theme="{theme}">` + `<head>` (charset, viewport, `<title>` placeholder, a `<style>` containing the inlined app CSS + preview CSS + KaTeX CSS + a small base reset + `customCss`) + `<body class="export">` + `renderMarkdown(text, { theme })`. To inline the CSS without a build step, `import appCss from '../../app.css?inline'`, `import previewCss from '../preview/preview.css?inline'`, and `import katexCss from 'katex/dist/katex.min.css?inline'` (Vite `?inline` imports file contents as a string; both `app.css` and `preview.css` contain no `@import`/`url()`, so they inline cleanly, and `vite/client` types the `?inline` module). The app CSS block is required because `preview.css` references its theme variables. Keep the layout container so the export looks like the preview (max-width, padding). (If `?inline` on the external katex package CSS fails under Vite 8, copy the KaTeX css import path that already works in the pipeline — `katex/dist/katex.min.css` is already imported there, so `?inline` on the same specifier should resolve.)

- [ ] **Step 3: Implement print.ts**

Create `src/lib/export/print.ts`: `export function printToPdf(): void` using `getCurrentWindow().print()` from `@tauri-apps/api/window`. (A dedicated print stylesheet for bookmarks/spacing is a nice-to-have; note it.)

- [ ] **Step 4: Wire the handlers in App.svelte**

In `src/App.svelte`: `async function exportHtml()` — if no active tab, return; `const html = await toStandaloneHtml(tab.content, resolvedBase, settings.customCss)`; derive a default picker name from the tab path (base name with its extension, + `.html`; e.g. `doc.md` → `doc.html`, untitled → `document.html`) the same way `doSaveAs` reads `tab.path`; `const picked = await pickSavePath(defaultName)`; if picked, `writeFile(picked, html)`. `async function exportPdf()` — `document.title = tab.path ?? 'Document'; printToPdf();` then restore the title. Pass `exportHtml`/`exportPdf` to the MenuBar's `onExportHtml`/`onExportPdf` props (replacing the `() => {}` no-ops at App.svelte:434-435); the MenuBar items and their `disabled: !hasTab` already exist, so no MenuBar change. Add keyboard shortcut `Ctrl+Shift+E` → `exportHtml()` in `onKeyDown` (guard on `e.shiftKey`, preventDefault).

- [ ] **Step 5: Run check, test, build**

Run: `npm run check && npm run test && npm run build`
Expected: check 0/0, export test green, build ok.

- [ ] **Step 6: Commit**

```bash
git add src/lib/export/exportHtml.ts src/lib/export/exportHtml.test.ts src/lib/export/print.ts src/App.svelte
git commit -m "feat: export the active document to standalone HTML and PDF

Export renders the document through the existing pipeline and wraps it in
a self-contained HTML file (inlined preview + KaTeX CSS, shiki inline
styles, Mermaid SVGs) that works offline. Print to PDF uses the webview
print with the document title set. Both are in the File menu and bound to
Ctrl+Shift+E."
```

**human-verify:** File → Export as HTML on a doc with code, math, a callout, and a mermaid diagram; open the saved `.html` in a browser and confirm it looks like the preview and works offline (no external requests). File → Print/Save as PDF opens the print dialog with the right title.

---

### Task 8: Vim mode (monaco-vim)

**Files:**
- Modify: `src/lib/editor/monacoSetup.ts`
- Modify: `src/App.svelte` (the $effect that applies vim to the active editor)
- Modify: `package.json` + `package-lock.json` (add `monaco-vim`)

**Interfaces:**
- Consumes: the active Monaco editor and the `settings.vim` flag.
- Produces: Vim mode enabled/disabled per the settings toggle, with mode indicator.

- [ ] **Step 1: Install monaco-vim and verify its API on disk**

Run: `npm install monaco-vim` (explicit dependency addition; not `git add -A`). Then read `node_modules/monaco-vim` for its exports (the standard usage is `import { createVim } from 'monaco-vim'; createVim(editor);` returning a disposable — verify the exact export name and signature on disk before use). Record what you find.

- [ ] **Step 2: Wire vim into editor setup**

In `monacoSetup.ts`, add `export function setVimEnabled(editor: monaco.editor.IStandaloneCodeEditor, enabled: boolean)` that creates the vim binding once when enabled and disposes it when disabled (track a module-level `WeakMap` of editor→disposable). In `App.svelte`, an `$effect` reads `settings.vim` and the active editor and calls `setVimEnabled(ed, settings.vim)`. Ensure it runs on editor adoption (tab switch) so a newly adopted editor picks up the current vim state (mirrors the zoom effect pattern).

- [ ] **Step 3: Run check, test, build**

Run: `npm run check && npm run test && npm run build`
Expected: check 0/0 (add a tiny ambient declaration in `src/types/` only if monaco-vim ships no types and there is no other clean path), build ok.

- [ ] **Step 4: Commit**

```bash
git add src/lib/editor/monacoSetup.ts src/App.svelte package.json package-lock.json
git commit -m "feat: add toggleable Vim mode via monaco-vim

When the vim setting is on, the active editor gets a monaco-vim binding;
turning it off disposes it. The binding is re-applied to a newly adopted
editor on tab switch, mirroring the zoom effect."
```

**human-verify:** enable Vim in Settings; `i` enters insert mode, `Esc` returns to normal, `h/j/k/l` and motions work; disable it and keys behave normally again; switching tabs keeps vim state consistent.

---

### Task 9: Formatting toolbar

**Files:**
- Create: `src/lib/editor/actions.ts`
- Modify: `src/lib/ui/Toolbar.svelte`
- Modify: `src/App.svelte`

**Interfaces:**
- `actions.ts`: `export function surroundSelection(editor, before: string, after: string)`, `export function toggleLinePrefix(editor, prefix: string)`, `export function wrapLine(editor, before: string, after: string)`. All take the active `monaco.editor.IStandaloneCodeEditor`.
- Toolbar: a small formatting group (icon buttons: `bold`, `italic`, `heading`, `link`, `list`, `code`, `table`) shown only when a tab is open; each calls an action.

- [ ] **Step 1: Implement the action helpers**

Create `src/lib/editor/actions.ts`. Use the Monaco editor's `executeEdits`/`trigger` + `getModel`/`getSelection`/`getWordAtPosition` to implement: `surroundSelection` (wrap the current selection, or insert an empty pair and place the caret between if no selection), `toggleLinePrefix` (toggle a markdown prefix like `# `, `- `, `> ` at the start of the affected lines), `wrapLine` (wrap each selected line). These are DOM-free (pure editor API). Monaco is hard to unit-test headless (the existing suite mocks monacoSetup), so gate on check + a human-verify note rather than forcing a brittle editor mock.

- [ ] **Step 2: Add the formatting group to the Toolbar**

In `Toolbar.svelte`, when `hasTab`, render a formatting icon-button group (bold/italic/heading/link/list/code/table) that calls handlers passed in (`onBold`, `onItalic`, `onHeading`, `onLink`, `onList`, `onCode`, `onTable`). In `App.svelte`, implement those handlers by calling the `actions.ts` functions on `store.active.editor`.

- [ ] **Step 3: Run check, test, build**

Run: `npm run check && npm run test && npm run build`
Expected: check 0/0, build ok.

- [ ] **Step 4: Commit**

```bash
git add src/lib/editor/actions.ts src/lib/ui/Toolbar.svelte src/App.svelte
git commit -m "feat: add a formatting toolbar for bold, italic, headings, links

Icon buttons in the toolbar apply markdown formatting to the selection or
line via small editor-action helpers (surround, toggle line prefix, wrap
line), reusing the active Monaco editor."
```

**human-verify:** in a doc, select text and click bold/italic to wrap it; put the cursor on a line and click heading/list to toggle the prefix; the link button inserts `[]()`; changes are editable and undoable.

---

### Task 10: Quick open + command palette

**Files:**
- Create: `src/lib/ui/fuzzy.ts`
- Create: `src/lib/ui/fuzzy.test.ts`
- Create: `src/lib/ui/QuickOpen.svelte`
- Create: `src/lib/ui/CommandPalette.svelte`
- Modify: `src/App.svelte`

**Interfaces:**
- `fuzzy.ts`: `export function fuzzyScore(query: string, target: string): number` (0 = no match, higher = better) and `export function filterByFuzzy<T>(query: string, items: T[], label: (i: T) => string): T[]`.
- `QuickOpen.svelte` props: `open: boolean`, `items: { id: string; label: string; hint?: string }[]`, `onSelect: (item) => void`, `onClose: () => void`.
- `CommandPalette.svelte` props: `open: boolean`, `commands: { id: string; label: string; run: () => void }[]`, `onClose: () => void`.

- [ ] **Step 1: Write the failing fuzzy test**

Create `src/lib/ui/fuzzy.ts` with `fuzzyScore` (subsequence match: characters of `query` appear in `target` in order; score by proximity/consecutive runs; 0 if not a subsequence) and `filterByFuzzy`. Create `src/lib/ui/fuzzy.test.ts`:
```ts
import { test, expect } from 'vitest';
import { fuzzyScore, filterByFuzzy } from './fuzzy';

test('fuzzyScore matches a subsequence and rejects a non-subsequence', () => {
  expect(fuzzyScore('md', 'markdown-syntax.md')).toBeGreaterThan(0);
  expect(fuzzyScore('xzz', 'markdown')).toBe(0);
});

test('filterByFuzzy returns matches and drops non-matches', () => {
  const items = ['markdown-syntax.md', 'notes.md', 'zzz.txt'];
  const out = filterByFuzzy('md', items, (s) => s).map((s) => s);
  expect(out).toContain('markdown-syntax.md');
  expect(out).toContain('notes.md');
  expect(out).not.toContain('zzz.txt');
});
```
Run `npx vitest run src/lib/ui/fuzzy.test.ts` → RED, then implement to GREEN.

- [ ] **Step 2: Build the QuickOpen overlay**

Create `QuickOpen.svelte`: a top-centered input (like VS Code) over a dimmed backdrop. As you type, filter `items` with `filterByFuzzy` and show a ranked list; arrow keys move the selection, `Enter` runs `onSelect(selected)`, `Escape` runs `onClose`. Auto-focus the input on open. `role="dialog"`.

- [ ] **Step 3: Build the CommandPalette overlay**

Create `CommandPalette.svelte`: same overlay shell, but each item is a `command` with a `run`; Enter runs it and closes. (Reuse the overlay styling; a shared `Overlay` sub-component is fine.)

- [ ] **Step 4: Wire into App.svelte**

Add `showQuickOpen` / `showPalette` state. In `onKeyDown`: `Ctrl+P` → quick open, `Ctrl+Shift+P` → palette. Quick open items = the session `recent` list (id=path, label=filename, hint=path), `onSelect` = `openPath`. Palette commands = a list built from current capabilities: New file, Open, Save, Save As, Toggle theme, Toggle TOC, Toggle zen, Export HTML, Print, Settings, and view-mode switches. Pass `onClose` to close the respective state.

- [ ] **Step 5: Run check, test, build**

Run: `npm run check && npm run test && npm run build`
Expected: check 0/0, fuzzy test green, build ok.

- [ ] **Step 6: Commit**

```bash
git add src/lib/ui/fuzzy.ts src/lib/ui/fuzzy.test.ts src/lib/ui/QuickOpen.svelte src/lib/ui/CommandPalette.svelte src/App.svelte
git commit -m "feat: add quick open (Ctrl+P) and a command palette (Ctrl+Shift+P)

A shared fuzzy overlay provides a Ctrl+P file picker over recent files and
a Ctrl+Shift+P palette of app commands. The fuzzy matcher (subsequence with
proximity scoring) is unit-tested; the overlays rank, arrow-key, and
Enter-select."
```

**human-verify:** Ctrl+P shows the picker; typing a fragment narrows recent files; Enter opens the selected file. Ctrl+Shift+P lists commands; running one (e.g. Toggle theme) works and closes the palette; Escape closes both.

---

### Task 11: Rich paste (HTML → Markdown)

**Files:**
- Create: `src/lib/preview/htmlToMarkdown.ts`
- Create: `src/lib/preview/htmlToMarkdown.test.ts`
- Modify: `src/lib/ui/ImagePaste.svelte`
- (Spellcheck was dropped for the whole phase (see the Scope note at the top), so it is not wired here. `monacoSetup.ts` and `App.svelte` are unchanged by this task.)

**Interfaces:**
- Rich paste: the existing `paste` listener now also checks `e.clipboardData` for `text/html`; if present and the content has markup, convert to Markdown and insert; otherwise fall back to the existing plain-text behavior (image handling stays first).
- `htmlToMarkdown(html: string): string` (pure + tested) using the already-present `hast-util-from-html` to parse and a small hast→markdown serializer (headings `#`, bold/italic, links, lists, paragraphs, code).

- [ ] **Step 1: Write the failing htmlToMarkdown test**

Create `src/lib/preview/htmlToMarkdown.ts` and `src/lib/preview/htmlToMarkdown.test.ts`:
```ts
import { test, expect } from 'vitest';
import { htmlToMarkdown } from './htmlToMarkdown';

test('converts common rich-text HTML to markdown', () => {
  expect(htmlToMarkdown('<h1>Title</h1>')).toBe('# Title');
  expect(htmlToMarkdown('<p>Hello <b>world</b></p>')).toContain('Hello **world**');
  expect(htmlToMarkdown('<a href="https://x.y">link</a>')).toBe('[link](https://x.y)');
  expect(htmlToMarkdown('<ul><li>one</li><li>two</li></ul>')).toContain('- one');
});
```
Run → RED, then implement to GREEN (map `h1..h6`→`#`+text, `strong/b`→`**`, `em/i`→`*`, `a`→`[text](href)`, `ul/ol li`→`- ` / `1. `, `p`→paragraph, `code`→backticks, `pre`→fence; strip unknown wrappers to their text).

- [ ] **Step 2: Wire rich paste**

In `ImagePaste.svelte`'s paste handler, before the default plain-text path: read `e.clipboardData?.getData('text/html')`; if it is present and contains an HTML tag (simple `/<[a-z]/i.test(html)`), `e.preventDefault()` and insert `htmlToMarkdown(html)` at the cursor (use the existing insert helper, adjusted to insert at the cursor). Keep the image branch first and the plain-text fallback last.

- [ ] **Step 3: Run check, test, build**

Run: `npm run check && npm run test && npm run build`
Expected: check 0/0, htmlToMarkdown test green, build ok.

- [ ] **Step 4: Commit**

```bash
git add src/lib/preview/htmlToMarkdown.ts src/lib/preview/htmlToMarkdown.test.ts src/lib/ui/ImagePaste.svelte
git commit -m "feat: convert rich-text paste to markdown

Pasting web/Word/Excel HTML converts to markdown (via hast) instead of
dropping to plain text; images and plain text keep their existing paths."
```

**human-verify:** copy a styled paragraph/heading/list from a browser or Word into the editor; it lands as markdown (headings, bold, links, list items) not a blob of text; confirm plain-text and image paste still work.

---

## Spec coverage (Phase 4)

- UI alignment (user additions): icons (Task 1), menu bar (Task 4), status bar pinned to bottom (Task 2), home page (Task 3).
- Full theme system + follow-system: Task 5. (VS Code theme *import* — parse a theme JSON and generate CSS vars + a Monaco theme — is a follow-on; Task 5 lays the preset/vars foundation it plugs into. Note it as the next increment.)
- Settings UI + custom CSS: Task 6 (custom CSS applies to the preview via a SplitView prop; word wrap to the editor; vim stored for Task 8).
- Spellcheck toggle: DROPPED for the phase (see Scope note) — the preview is not editable and Monaco 0.57 has no spellcheck option, so the toggle would be a no-op.
- HTML export + print to PDF: Task 7.
- Vim mode: Task 8.
- Formatting toolbar: Task 9.
- Quick open + command palette: Task 10.
- Rich paste to Markdown: Task 11.
- Custom CSS application to preview + export: Task 6 (store) applied in the preview effect and in `toStandaloneHtml` (Task 7).
- Deferred to a later phase: self-update + packaging/CI (+ the CSP that ships with it).

## Human-verify list (real display, after `npm run tauri dev`)

- Icons render correctly in light and dark and inherit the button color.
- Menu bar: each menu opens, items run, disabled items are dimmed, dropdown closes on outside click and Escape.
- Status bar is on the very bottom row when the window is resized small and tall.
- Home page: Welcome heading, Open/New icon buttons, recent list; clicking a recent row opens it.
- Themes: light/dark/system all switch chrome + preview + editor together; system follows the OS live.
- Settings panel: opens/closes, toggles apply and persist across relaunch.
- Export HTML: open the saved file offline in a browser; code/math/callout/mermaid all present; Print/PDF opens the print dialog with the right title.
- Vim mode: enter/exit and motions work; persists per setting; consistent across tabs.
- Formatting toolbar: bold/italic/heading/list/link apply to selection/line and are undoable.
- Quick open / command palette: Ctrl+P and Ctrl+Shift+P; fuzzy filter; Enter selects/runs; Escape closes.
- Rich paste: web/Word/Excel HTML becomes markdown; images and plain text still work.
