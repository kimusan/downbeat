# Markpad-style chrome and home view — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace downbeat's three stacked chrome rows with one Markpad-style frameless 36px title row (app-icon menu, chip tabs, toolbar cluster, window controls), plus a Markpad-style home view with recent-file cards.

**Architecture:** New `TitleBar.svelte` (composing a new `TabStrip.svelte`) replaces MenuBar/Toolbar/TabBar; a new `window/mode.ts` owns decoration mode and cross-window sync; formatting buttons move from window chrome to a new `EditorToolbar.svelte` above the editor pane. A persisted `systemTitleBar` setting is the Linux escape hatch, applied before the window is shown (no flicker) and synced live across windows via a Tauri event.

**Tech Stack:** Tauri 2, Svelte 5 (runes), TypeScript, Monaco, Vitest (node env, pure-logic tests only — no component-test deps exist; UI tasks verify via `npm run check` and manual run).

**Spec:** `docs/superpowers/specs/2026-12-16-markpad-chrome-design.md`

## Global Constraints

- Stack unchanged: Tauri 2, Svelte 5 runes, Monaco, TypeScript. No new npm dependencies.
- macOS out of scope entirely (spec Non-goals). Target: Linux Wayland (dev machine), Windows best-effort.
- Title row: 36px tall; tabs 28px chips, min-width 100px / max-width 200px, radius 8px, 12px font, 4px gaps; toolbar buttons 28x28, 4px gap cluster; window controls 46x32; segmented control inner buttons 26x24, 1px border, radius 6px.
- Palette: window canvas `#FDFDFD` light / `#181818` dark; tab active chips `#dee1e6` / `#2d2e30`; accent `#0969da` / `#4390fc`; hover wash `rgba(51,54,56,0.05)` / `rgba(255,255,255,0.05)`; close-control hover `#e81123`.
- UI font stack: `"Segoe UI Variable Display", "Segoe UI", system-ui, -apple-system, sans-serif`; chrome text 12px, menus 13px. Status bar 22px. Editor toolbar 34px.
- All existing features keep working: multi-window, session restore, file watching, quick open, palette, zen, TOC, settings, image paste, drag-drop open, unsaved-changes guards. Keyboard shortcuts unchanged.
- `src/app.css` static rules and `src/lib/theme/themes.ts` PRESETS must stay mirrored (they duplicate the same vars).
- Zen mode: Esc exits; all visible chrome hidden; a ~6px invisible drag strip remains at the top when frameless.
- `systemTitleBar` default `false`; toggle lives in the kebab menu (checkable, "Use system title bar") and Settings.

## Review Focus

Five failure modes the task tests don't cover; each gets its check added where noted:

1. **Close the last tab** — app must fall back to the home view with no dead tab strip (Task 12 manual check + TabStrip empty render).
2. **Secondary windows** — a new window opened from the file menu must start with the right decoration mode and no visible flash (Task 3 + Task 12: config `visible: false`, child shows itself).
3. **Drag regions eat clicks** — `data-tauri-drag-region` on the row background must not block clicks on tabs, buttons, or menus (Task 8 manual check: drag only on trailing strip area/row padding).
4. **Dirty-tab close guard** — close X and middle-click must still route through the existing confirm dialog (Task 7 manual check).
5. **Frameless + zen = trapped window** — window must remain movable via the 6px strip and Esc must still exit (Task 12 manual check).

---

### Task 1: `systemTitleBar` setting

**Files:**
- Modify: `src/lib/theme/settings.ts`
- Test: `src/lib/theme/settings.test.ts` (create)

**Interfaces:**
- Consumes: existing `AppSettings`, `normalizeSettings`, `DEFAULT_SETTINGS`.
- Produces: `AppSettings.systemTitleBar: boolean`, default `false`; `normalizeSettings` accepts/validates it.

- [ ] **Step 1: Write the failing test** in `src/lib/theme/settings.test.ts`:

```ts
import { test, expect } from 'vitest';
import { DEFAULT_SETTINGS, normalizeSettings } from './settings';

test('default settings have systemTitleBar false', () => {
  expect(DEFAULT_SETTINGS.systemTitleBar).toBe(false);
});

test('normalizeSettings keeps boolean systemTitleBar and defaults missing to false', () => {
  expect(normalizeSettings({ systemTitleBar: true }).systemTitleBar).toBe(true);
  expect(normalizeSettings({}).systemTitleBar).toBe(false);
  expect(normalizeSettings({ systemTitleBar: 'yes' }).systemTitleBar).toBe(false);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/theme/settings.test.ts`
Expected: FAIL (property `systemTitleBar` missing).

- [ ] **Step 3: Implement** — add `systemTitleBar: boolean` to `AppSettings`, `systemTitleBar: false` to `DEFAULT_SETTINGS`, and `systemTitleBar: asBoolean(r.systemTitleBar, DEFAULT_SETTINGS.systemTitleBar)` to `normalizeSettings` in `src/lib/theme/settings.ts`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/theme/settings.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/theme/settings.ts src/lib/theme/settings.test.ts
git commit -m "add systemTitleBar setting"
```

### Task 2: `removeRecent` for the home view's remove button

**Files:**
- Modify: `src/lib/tabs/session.ts`
- Test: `src/lib/tabs/session.test.ts` (existing file — append)

**Interfaces:**
- Consumes: existing `Session`, `RecentEntry`.
- Produces: `removeRecent(session: Session, path: string): Session` — pure; drops the entry with that exact path, keeps order of the rest.

- [ ] **Step 1: Write the failing test** (append to `src/lib/tabs/session.test.ts`, follow its existing import style):

```ts
test('removeRecent drops only the matching path and keeps order', () => {
  const s = sessionDefaults();
  const withEntries = { ...s, recent: [
    { path: '/a.md', mtime: 3 },
    { path: '/b.md', mtime: 2 },
    { path: '/c.md', mtime: 1 },
  ] };
  const next = removeRecent(withEntries, '/b.md');
  expect(next.recent.map((r) => r.path)).toEqual(['/a.md', '/c.md']);
  expect(removeRecent(withEntries, '/zz.md').recent).toHaveLength(3);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/tabs/session.test.ts`
Expected: FAIL (`removeRecent` not defined).

- [ ] **Step 3: Implement `removeRecent`** in `src/lib/tabs/session.ts` next to `addRecent` (mirror its pure style).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/tabs/session.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/tabs/session.ts src/lib/tabs/session.test.ts
git commit -m "add removeRecent to session"
```

### Task 3: Window-mode module and secondary-window threading

**Files:**
- Create: `src/lib/window/mode.ts`
- Modify: `src/lib/tabs/windows.ts`

**Interfaces:**
- Consumes: `@tauri-apps/api/window` `getCurrentWindow`, `@tauri-apps/api/event` `emit`/`listen`.
- Produces:
  - `export const TITLEBAR_MODE_EVENT = 'db-titlebar-mode'`
  - `export async function applyTitleBarMode(systemTitleBar: boolean): Promise<void>` — `setDecorations(systemTitleBar)` on the current window.
  - `export async function broadcastTitleBarMode(systemTitleBar: boolean): Promise<void>` — `emit(TITLEBAR_MODE_EVENT, { systemTitleBar })` to all windows.
  - `export function onTitleBarModeChange(cb: (systemTitleBar: boolean) => void): Promise<() => void>` — `listen` wrapper returning the unlisten fn.
  - `openWindowWithFiles(paths: string[], opts?: { systemTitleBar?: boolean }): Promise<void>` (windows.ts) — new windows are created with `decorations: !!opts?.systemTitleBar`, `visible: false` (the child App shows itself, Task 12).

- [ ] **Step 1: Implement `src/lib/window/mode.ts`** with the four exports above. No unit tests (thin Tauri wrappers; vitest runs in node where Tauri APIs don't exist). One body per function; nothing else exported.
- [ ] **Step 2: Modify `openWindowWithFiles`** — add the `opts` parameter and set `decorations`/`visible` in the `WebviewWindow` options as specified.
- [ ] **Step 3: Verify types**

Run: `npm run check`
Expected: PASS, no new errors.

- [ ] **Step 4: Commit**

```bash
git add src/lib/window/mode.ts src/lib/tabs/windows.ts
git commit -m "add window decoration mode module and thread it into new windows"
```

### Task 4: Tauri config and capabilities

**Files:**
- Modify: `src-tauri/tauri.conf.json`
- Modify: `src-tauri/capabilities/default.json`

**Interfaces:**
- Produces: main window with `"decorations": false, "visible": false`; capability permissions `core:window:allow-minimize`, `core:window:allow-toggle-maximize`, `core:window:allow-close`, `core:window:allow-start-dragging`, `core:window:allow-set-decorations`, `core:window:allow-is-maximized`, `core:window:allow-show`, `core:window:allow-set-focus` (focus already present — keep it).

- [ ] **Step 1: Edit `tauri.conf.json`** — inside `app.windows[0]` add `"decorations": false` and `"visible": false`. Leave size/title/min-size as is.
- [ ] **Step 2: Edit `capabilities/default.json`** — append the permission list above to `permissions`.
- [ ] **Step 3: Verify the app still launches** (window stays hidden until Task 12 wires `show()` — for now verify no config/permission errors)

Run: `npm run tauri dev` (kill after the window process starts; the webview compiling without config errors is the pass condition; a hidden window is expected at this stage)
Expected: no config parse or capability errors in output.

- [ ] **Step 4: Commit**

```bash
git add src-tauri/tauri.conf.json src-tauri/capabilities/default.json
git commit -m "frameless hidden-by-default window and window-control capabilities"
```

### Task 5: Palette, fonts, and app version define

**Files:**
- Modify: `src/app.css`
- Modify: `src/lib/theme/themes.ts`
- Modify: `vite.config.ts`
- Create: `src/types/globals.d.ts`
- Test: `src/lib/theme/themes.test.ts` (create)

**Interfaces:**
- Produces: CSS vars `--tab-active-bg`, `--accent`, `--hover-wash` in both `:root`/dark static CSS and both `PRESETS` entries; `--toolbar-bg`/`--status-bg` become `#FDFDFD`/`#181818`; global `__APP_VERSION__: string` available to TS code.

- [ ] **Step 1: Write the failing test** in `src/lib/theme/themes.test.ts`:

```ts
import { test, expect } from 'vitest';
import { PRESETS } from './themes';

test('presets carry the markpad chrome vars and mirror app.css values', () => {
  const light = PRESETS.find((p) => p.id === 'light')!;
  const dark = PRESETS.find((p) => p.id === 'dark')!;
  expect(light.vars['--tab-active-bg']).toBe('#dee1e6');
  expect(dark.vars['--tab-active-bg']).toBe('#2d2e30');
  expect(light.vars['--accent']).toBe('#0969da');
  expect(dark.vars['--accent']).toBe('#4390fc');
  expect(light.vars['--toolbar-bg']).toBe('#FDFDFD');
  expect(dark.vars['--toolbar-bg']).toBe('#181818');
  for (const p of PRESETS) {
    for (const k of ['--tab-active-bg', '--accent', '--hover-wash']) {
      expect(p.vars[k]).toBeTruthy();
    }
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/theme/themes.test.ts`
Expected: FAIL.

- [ ] **Step 3: Update `themes.ts` and `app.css` in lockstep:**
  - `--toolbar-bg` and `--status-bg`: `#FDFDFD` light, `#181818` dark.
  - New: `--tab-active-bg` (`#dee1e6` / `#2d2e30`), `--accent` (`#0969da` / `#4390fc`), `--hover-wash` (`rgba(51,54,56,0.05)` / `rgba(255,255,255,0.05)`).
  - In `app.css` only (not a preset var): set `body { font-family: "Segoe UI Variable Display", "Segoe UI", system-ui, -apple-system, sans-serif; }`.
- [ ] **Step 4: Add the version define** — in `vite.config.ts` add `define: { __APP_VERSION__: JSON.stringify('<read version from package.json>') }` (import package.json with a `resolveJsonModule`-compatible tsconfig — it already resolves since Vite handles it; keep it simple by importing pkg at top of vite.config.ts). Create `src/types/globals.d.ts` with `declare const __APP_VERSION__: string;`.
- [ ] **Step 5: Run tests and check**

Run: `npx vitest run src/lib/theme/themes.test.ts && npm run check`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/app.css src/lib/theme/themes.ts vite.config.ts src/types/globals.d.ts src/lib/theme/themes.test.ts
git commit -m "markpad palette vars, ui font, and app version define"
```

### Task 6: New icons

**Files:**
- Modify: `src/lib/ui/icons.ts`
- Test: `src/lib/ui/icons.test.ts` (extend `names` array)

**Interfaces:**
- Produces: `IconName` additions: `'kebab'` (three horizontal dots), `'plus'` (new tab), `'minimize'`, `'maximize'` (square outline), `'restore'` (two overlapping squares), `'logo'` (a simple markdown-mark: rounded rect with an "M"-like down-chevron + bar — any clean 16x16 stroke glyph the implementer draws).

- [ ] **Step 1: Extend the test** — add the six new names to the `names` array in `icons.test.ts`.
- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/ui/icons.test.ts`
Expected: FAIL (unknown icon names).

- [ ] **Step 3: Implement** — add the six `PATHS` entries and `IconName` members in `icons.ts`, same 16x16 stroke style as the rest (12x12 visual size for window glyphs is achieved via CSS width/height on the svg at render time — `icon()` output stays 16x16 viewBox; TitleBar CSS scales it).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/ui/icons.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/ui/icons.ts src/lib/ui/icons.test.ts
git commit -m "add kebab, plus, window-control, and logo icons"
```

### Task 7: TabStrip component

**Files:**
- Create: `src/lib/ui/TabStrip.svelte`

**Interfaces:**
- Consumes: `TabModel` from `../tabs/TabModel.svelte`.
- Produces (props): `tabs: TabModel[]`, `active: TabModel | null`, `onActivate: (tab: TabModel) => void`, `onClose: (tab: TabModel) => void`, `onNew: () => void` (the `+` button).
- Renders: horizontal strip of 28px chip tabs per Global Constraints, plus trailing `+` button (28x28, `icon('plus')`), then an empty trailing `div.drag-fill` with `data-tauri-drag-region` and `flex: 1`.

- [ ] **Step 1: Implement `TabStrip.svelte`:**
  - Tab: 28px tall, radius 8px, `min/max-width` 100/200px, 12px font, label ellipsized, active gets `var(--tab-active-bg)`; inactive muted text, hover `var(--hover-wash)`.
  - Close: 18x18 button, `opacity: 0`, visible on tab hover/active; dirty tabs show an 8px dot (CSS circle) in its place until hover. `stopPropagation` on click.
  - Middle-click (`auxclick`, `button === 1`) closes.
  - Strip: `overflow-x: auto` with `scrollbar-width: none`, `onwheel` translates vertical delta to `scrollLeft` (passive), active tab `scrollIntoView({ block: 'nearest', inline: 'nearest' })` via an `$effect` only when it's out of view.
  - Keyboard: keep the existing Enter/Space activation and `tabindex` pattern from the old TabBar.
- [ ] **Step 2: Verify types**

Run: `npm run check`
Expected: PASS.

- [ ] **Step 3: Manual check** (after Task 8 wires it; if executing tasks in order, defer this to Task 8's manual step)
- [ ] **Step 4: Commit**

```bash
git add src/lib/ui/TabStrip.svelte
git commit -m "markpad-style tab strip component"
```

### Task 8: TitleBar component

**Files:**
- Create: `src/lib/ui/TitleBar.svelte`

**Interfaces:**
- Consumes: `TabStrip`, `icon`, `ViewMode` from `./types`, `applyTitleBarMode` not needed here (App owns mode).
- Produces (props — all callbacks, mirroring what App.svelte already passes to the three old components):
  `tabs`, `active`, `onActivate(tab)`, `onClose(tab)`, `onNewTab()`, `onNew()`, `onOpen()`, `onSave()`, `onSaveAs()`, `onNewWindow()`, `onExportHtml()`, `onExportPdf()`, `onSettings()`, `onAbout()`, `dirty: boolean`, `hasTab: boolean`, `activeView: ViewMode | null`, `onView(v: ViewMode)`, `theme: 'light' | 'dark'` (resolved base, for the toggle icon), `themePref: 'light' | 'dark' | 'system'`, `onTheme(t)`, `showToc: boolean`, `onToggleToc()`, `zen: boolean`, `onZen()`, `zoomPct: number`, `onZoomIn()`, `onZoomOut()`, `onResetZoom()`, `systemTitleBar: boolean`, `onSystemTitleBar(v: boolean)`.
- Renders (left to right): logo button + file dropdown; TabStrip; toolbar cluster (theme toggle, TOC, zen, kebab dropdown, view segmented control); window controls when `!systemTitleBar`.

- [ ] **Step 1: Implement `TitleBar.svelte`:**
  - Row: 36px, `display: flex`, `align-items: center`, `gap: 4px`, `padding: 0 0 0 6px`, background `var(--toolbar-bg)`, `border-bottom: 1px solid var(--border)`, class `titlebar`.
  - Logo button: 28x28, `icon('logo')`, opens file dropdown: New file (Ctrl+N), Open... (Ctrl+O), Save (Ctrl+S, disabled `!dirty`), Save As... (disabled `!hasTab`), sep, Export as HTML..., Print / Save as PDF..., sep, New window, sep, Settings..., About Downbeat.
  - File and kebab dropdowns: copy the dropdown mechanics and CSS from the old `MenuBar.svelte` (open-menu state, outside-click close, Escape close with `stopPropagation`, arrow-key navigation, hint column, separators).
  - Toolbar cluster: `margin-left: auto`, 4px gap, 28x28 icon buttons (theme toggle sun/moon by resolved base, TOC `panel`, zen `list-tree`, kebab `kebab`), toggled buttons use `background: var(--tab-active-bg)`.
  - Kebab dropdown: Zoom in / Zoom out / Reset zoom (disabled at 80/160 bounds, live `{zoomPct}%` label), sep, Theme: light/dark/system (checkmarks via `themePref`), sep, "Use system title bar" (checked = `systemTitleBar`, calls `onSystemTitleBar(!systemTitleBar)`), sep, Settings....
  - View segmented control (last item): 1px `var(--border)` border, radius 6px, inner buttons 26x24 labeled Edit / Split / Preview, active gets `var(--tab-active-bg)`; disabled look when `!hasTab`.
  - Window controls (only `{#if !systemTitleBar}`): minimize (`icon('minimize')`), maximize/restore (`icon('maximize')`/`icon('restore')`, track `isMaximized()` on focus + after toggling), close (`icon('close')`); each 46x32, svg scaled to 12x12 via CSS; close hover background `#e81123` with white glyph; other hovers `var(--hover-wash)`. Buttons call `getCurrentWindow().minimize()/.toggleMaximize()/.close()`.
  - The maximize/restore button double-clicks on the row background: add `ondblclick` on the row that calls `toggleMaximize()` — but only when the event target is the row itself or a `data-tauri-drag-region` element (so double-clicking a tab or button never maximizes).
- [ ] **Step 2: Verify types**

Run: `npm run check`
Expected: PASS (TitleBar unused-yet is fine; it's imported by nothing yet — svelte-check checks it standalone).

- [ ] **Step 3: Manual check happens in Task 12** once wired.
- [ ] **Step 4: Commit**

```bash
git add src/lib/ui/TitleBar.svelte
git commit -m "markpad-style condensed title bar with menus, tabs slot, and window controls"
```

### Task 9: Editor toolbar

**Files:**
- Create: `src/lib/ui/EditorToolbar.svelte`
- Modify: `src/lib/ui/SplitView.svelte`

**Interfaces:**
- Consumes: `icon`; the seven formatting handlers currently defined in App.svelte (`onBold`, `onItalic`, `onHeading`, `onLink`, `onList`, `onCode`, `onTable`).
- Produces (props): `onBold()` through `onTable()` — seven individual `() => void` props, same names as App.svelte's handlers. SplitView gains the same seven props (defaulting to no-ops) and forwards them.

- [ ] **Step 1: Implement `EditorToolbar.svelte`** — 34px bar (`min-height: 34px; padding: 3px 8px; border-bottom: 1px solid var(--border)`), 28x28 icon buttons with 2px gap: bold, italic, heading, link, list, code, table (existing icons).
- [ ] **Step 2: Wire into `SplitView.svelte`** — accept the seven new props; render `{#if editorVisible}<EditorToolbar ... />{/if}` directly above the editor pane element (inside the editor column, so it only exists in editor/split views).
- [ ] **Step 3: Verify types**

Run: `npm run check`
Expected: PASS (SplitView's new required props will be flagged in App.svelte — that error is expected and resolved in Task 12; to keep the tree green, give the seven props default no-op values `() => {}` in the `$props` destructure).

- [ ] **Step 4: Commit**

```bash
git add src/lib/ui/EditorToolbar.svelte src/lib/ui/SplitView.svelte
git commit -m "move formatting buttons to an editor-pane toolbar"
```

### Task 10: Home view rework

**Files:**
- Modify: `src/lib/ui/HomeView.svelte`

**Interfaces:**
- Consumes: `RecentEntry`, `icon`, `removeRecent` (via a new prop callback, not imported session logic).
- Produces (props): existing `recent`, `onOpen(path)`, `onPick()`, `onNew()` plus new `onRemove(path: string)`.

- [ ] **Step 1: Rework `HomeView.svelte`:**
  - Layout: full-height centered column, `max-width: 800px`, section entrance `slideUp 200ms` (translateY 8px to 0) animation.
  - Welcome line "Welcome to Downbeat" (plain `<p>`).
  - Action row, 12px gap: "Open File" primary — `background: var(--accent)`, white text, `padding: 8px 20px`, radius 6px, 14px font, `icon('folder')`; "New File" secondary — `var(--hover-wash)` background, 1px `var(--border)`, `icon('file-plus')`.
  - "Recent files" section: centered 14px/600 heading; grid `repeat(auto-fit, minmax(220px, 220px))`, 12px gap. Card: subtle background `var(--hover-wash)` at rest — use `rgba(127,127,127,0.06)`-style token consistent with theme via `var(--card-bg, rgba(127,127,127,0.08))` if needed; 1px `var(--border)`, radius 8px, `padding: 12px 16px`; `icon('file-plus')` (or `'folder'`) at 24px, 60% opacity; filename 13px/500 ellipsized; path 11px, 50% opacity, `direction: rtl` so long paths show their end. Hover: accent border + `box-shadow: 0 4px 12px rgba(0,0,0,0.08)`. Remove button: 18x18 `icon('close')` top-right, `opacity: 0` until card hover, `stopPropagation`.
  - Version tag: bottom-center, 10px, 25% opacity, `{__APP_VERSION__}`.
  - Empty recents: one 14px line at 50% opacity ("No recent files yet" or similar).
- [ ] **Step 2: Verify types**

Run: `npm run check`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/lib/ui/HomeView.svelte
git commit -m "markpad-style home view with recent-file cards"
```

### Task 11: Status bar slim-down

**Files:**
- Modify: `src/lib/ui/StatusBar.svelte`

**Interfaces:**
- Produces: same props; new look only.

- [ ] **Step 1: Restyle** — 22px (`min-height: 22px; padding: 0 12px`), 12px font, first item gets `margin-left: auto` so items are right-aligned; keep Ln/Col, words, read time, bytes, saved/unsaved indicator. Dark rule already uses vars; keep.
- [ ] **Step 2: Verify types**

Run: `npm run check`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/lib/ui/StatusBar.svelte
git commit -m "slim 22px right-aligned status bar"
```

### Task 12: App.svelte rewiring, old chrome removal, window show

**Files:**
- Modify: `src/App.svelte`
- Modify: `src/app.css`
- Modify: `src/lib/tabs/windows.ts` (call site only — `onNewWindow` passes the setting)
- Delete: `src/lib/ui/MenuBar.svelte`, `src/lib/ui/Toolbar.svelte`, `src/lib/ui/TabBar.svelte`

**Interfaces:**
- Consumes: everything from Tasks 1–11.
- Produces: the final app shell.

- [ ] **Step 1: Rewire `App.svelte`:**
  - Remove MenuBar/Toolbar/TabBar imports and usage; import TitleBar.
  - Render order: error-bar, `TitleBar` (always, even with zero tabs), HomeView/SplitView, StatusBar.
  - Startup no-flicker: after `loadSettings()` resolves (the existing settings effect), call `await applyTitleBarMode(settings.systemTitleBar)` then `getCurrentWindow().show()`. Do this once; secondary windows run the same code path.
  - `setSystemTitleBar(v)`: `updateSettings({ systemTitleBar: v })`, `await applyTitleBarMode(v)`, `await broadcastTitleBarMode(v)`.
  - Register `onTitleBarModeChange((v) => { settings = { ...settings, systemTitleBar: v }; void applyTitleBarMode(v); })` once (skip rebroadcast).
  - `onNewWindow` calls `openWindowWithFiles([tab.path], { systemTitleBar: settings.systemTitleBar })`.
  - Pass the seven formatting handlers through SplitView to EditorToolbar.
  - Zen drag strip: after TitleBar, render `{#if zen && !settings.systemTitleBar}<div class="zen-drag" data-tauri-drag-region></div>{/if}` — `position: fixed; top: 0; left: 0; right: 0; height: 6px; z-index: 60`.
  - HomeView: pass `onRemove={(p) => { void mutateSession((s) => removeRecent(s, p)).then((s) => (session = s)); }}` and keep the rest.
  - About: keep the existing `ask()` dialog, now routed from the file menu (`onAbout`).
- [ ] **Step 2: Update `app.css` zen selectors** — replace `:is(.toolbar, .error-bar, .menubar)` and `.tabbar` selectors with `.titlebar` (keep `.error-bar` hidden in zen, keep `.status` hidden).
- [ ] **Step 3: Delete the three old components** and remove any now-unused icon imports they caused (check `icons.ts` usage: `'search'`, `'save-all'`, `'info'` may become unused — keep icons, they're harmless and tested; only remove imports that break nothing).
- [ ] **Step 4: Full static verification**

Run: `npm run check && npm run test`
Expected: both PASS.

- [ ] **Step 5: Manual verification on the dev machine (Wayland session)** — `npm run tauri dev`:
  - Window shows once, frameless, one 36px row; no flash of native decorations.
  - Drag by the row's trailing empty area moves the window; double-click there maximizes; double-click on a tab does not.
  - Min/max/restore/close work; close with unsaved changes still asks.
  - Tabs: open several files, chips scroll with wheel, active scrolls into view, close X appears on hover, dirty dot shows, middle-click closes (dirty prompts), `+` opens a new tab, closing the last tab lands on home view.
  - File menu and kebab: every item works (open, save, save-as, export HTML, PDF, new window, settings, about, zoom bounds, theme radios, "Use system title bar").
  - `systemTitleBar` toggle: window regains native title bar live; open a second window — it matches; toggle in the second window — the first updates too.
  - Zen: Esc exits; row hidden; 6px strip still drags the window.
  - Home view: recent cards render, hover glow, remove X works and the file disappears, version tag shows.
  - Dark and light themes both look right (chips, accent, canvas).
  - Edge-resize works under Wayland; if it does not, report to the user — do not silently change the default.
- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "replace stacked chrome with markpad-style frameless title bar"
```

### Task 13: Whole-branch verification

- [ ] **Step 1: Re-run everything**

Run: `npm run check && npm run test && npm run build`
Expected: all PASS.

- [ ] **Step 2: Fresh-eyes review** — dispatch a code reviewer over the full diff (all commits since the plan started) checking the Review Focus list: last-tab fallback, secondary-window mode, drag-region click safety, dirty-close guard, zen trap.
- [ ] **Step 3: Fix anything found and commit**

```bash
git add -A
git commit -m "review fixes for markpad chrome"
```
