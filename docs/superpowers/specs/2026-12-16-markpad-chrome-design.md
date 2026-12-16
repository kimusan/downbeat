# Markpad-style window chrome and home view — design

Date: 2026-12-16
Status: approved (approach A with systemTitleBar fallback; macOS out of scope)

## Intent

Downbeat should feel like Markpad (markpad.dev): a very condensed window where
tabs and toolbar share one border row, a polished home view with recent files,
and an overall lighter visual density. Today downbeat stacks a MenuBar, a
Toolbar, and a TabBar under the native OS title bar — four chrome bands before
any content. Markpad proves the target pattern on the identical stack
(Tauri 2 + Svelte 5 + Monaco): a frameless window with a single 36px custom
title row containing everything.

## Goals

1. One 36px title row holding, left to right: app-icon menu button, tab strip,
   right-aligned toolbar cluster, window controls (when frameless).
2. Markpad-density chrome: 28px chip tabs, 28x28 toolbar buttons, 12px UI font,
   4px gaps, 22px status bar.
3. A Markpad-style home view: centered welcome, accent "Open File" +
   secondary "New File" buttons, recent files as a grid of 220px cards,
   version tag at the bottom.
4. Markpad-adjacent palette while keeping GitHub Primer hues: window background
   `#FDFDFD` light / `#181818` dark, active tab chips `#dee1e6` / `#2d2e30`,
   accent `#0969da` (dark `#4390fc`).
5. Reliable on Linux (the dev machine). Frameless is the default, with a
   "system title bar" fallback setting that degrades to the same condensed
   row without custom window controls.

## Non-goals (v1)

- **macOS entirely.** The user confirmed macOS is not a requirement for this
  app; no traffic-light/overlay handling is built. If the app is ever run
  there, the frameless row with custom window controls simply applies.
- Window tags, tab side-column placement, user-configurable toolbar ordering,
  VS Code theme import, i18n, marquee-scrolling truncated tab titles,
  drag-to-reorder tabs, custom tooltip component with shortcut labels.
- No changes to editor, preview pipeline, session, or export logic beyond what
  the layout moves require (formatting buttons relocate; their handlers stay).

## Constraints

- Stack unchanged: Tauri 2, Svelte 5 runes, Monaco, TypeScript.
- All existing features keep working: multi-window, session restore, file
  watching, quick open, command palette, zen mode, TOC, settings, image paste,
  drag-drop open, unsaved-changes guards.
- Zen mode keeps hiding all chrome (Esc exits) — the title row is included.
- Keyboard shortcuts unchanged.

## Approaches

Considered three:

- **A. Full frameless restructure** — remove OS decorations, build the single
  36px row with custom window controls. Chosen: it is the defining Markpad
  feature and Markpad proves it on the same stack.
- **B. Condensed row under the native title bar** — cheaper, no window
  management risk, but never looks like Markpad. Rejected as the primary;
  retained as the Linux fallback mode (a runtime setting, same row component
  minus window controls and drag regions).
- **C. Polish only** — restyle the three existing rows. Rejected: doesn't
  deliver what was asked.

## Design

### 1. Window modes and platform handling

Primary target is the dev machine's Linux session, which is **Wayland**
(`WAYLAND_DISPLAY=wayland-0`, XWayland available via `DISPLAY=:0`); Windows is
best-effort with the same code. macOS is out of scope (no overlay handling).

- `decorations: false` and `visible: false` in tauri.conf.json window config.
  App.svelte loads settings first, applies the resolved decoration mode, then
  calls `show()` — so `systemTitleBar` users get no frameless flicker at
  launch and everyone gets a clean first paint. No Rust-side settings reading.
- New boolean setting `systemTitleBar` (default `false`, persisted in the
  existing settings store). When on: `setDecorations(true)` and the TitleBar
  hides its window-control buttons and drag regions. This is the Linux safety
  valve.
- **Discoverability**: the toggle appears as a checkable "Use system title
  bar" item in the kebab menu and in the Settings dialog. An escape hatch
  must be findable when frameless misbehaves.
- **Cross-window semantics**: live sync. `openWindowWithFiles` threads the
  current setting into every new `WebviewWindow`; toggling the setting in any
  window emits a Tauri event (same pattern as the existing `db-windows-ack`)
  that all windows listen for and re-apply. No restart-to-apply.
- **Zen mode under frameless**: zen keeps a ~6px invisible drag strip along
  the top edge so the window remains movable/grabbable with all visible chrome
  hidden. Esc still exits.
- Window dragging: `data-tauri-drag-region` attribute on the title row's empty
  areas (the strip trailing space and the row background). Double-click on a
  drag region toggles maximize (add a small manual handler if the platform
  doesn't provide it for drag regions).
- Capabilities: add `core:window:allow-minimize`, `allow-toggle-maximize`,
  `allow-close`, `allow-start-dragging`, `allow-set-decorations`,
  `allow-is-maximized`, `allow-show`, `allow-hide` to
  `src-tauri/capabilities/default.json`.
- Wayland caveat: edge-resize of frameless windows depends on the compositor;
  verification happens on the dev machine's actual session. If it proves
  flaky there, surface it to the user rather than silently flipping the
  default.

### 2. TitleBar component (new `src/lib/ui/TitleBar.svelte`)

Replaces MenuBar + Toolbar + TabBar as the top of `#app`. One flex row,
36px tall, `position: relative` inside the flex column (not `fixed`; the app
is a single-viewport flex column already):

- **Left: app icon button.** 16px app icon (reuse an existing simple glyph or
  the Tauri window icon), 28x28 hit area. Opens the "File" dropdown:
  New file (Ctrl+N), Open... (Ctrl+O), Save (Ctrl+S), Save As..., sep,
  Export as HTML..., Print / Save as PDF..., sep, New window, Settings...,
  sep, About Downbeat. This absorbs the old MenuBar's File and Help menus.
- **Tab strip.** `flex: 1`, horizontally scrollable with hidden scrollbars,
  wheel-scrolls sideways. See tabs below. Followed by a `+` new-tab button
  (28x28). The strip trailing space is a drag region.
- **Right: toolbar cluster.** `margin-left: auto`, 4px gap, 28x28 icon
  buttons: theme toggle, TOC toggle, zen toggle, kebab (⋮) dropdown, then the
  Edit|Split|Preview segmented control (1px border, 6px radius, inner buttons
  26x24) as the last item. The kebab holds: Zoom in/out/reset (with live %),
  sep, Theme: light/dark/system (radio), sep, Use system title bar (checkable,
  live across windows), Settings... — absorbing the old Edit and View menus.
- **Window controls** (frameless, non-macOS only): minimize / toggle maximize
  / close, each 46x32, SVG glyphs; close hover `#e81123`. Hidden entirely in
  systemTitleBar mode and on macOS.
- Row background `var(--toolbar-bg)`; bottom border 1px `var(--border)`.
- Reuse the existing dropdown/menu CSS patterns from MenuBar.svelte (click to
  open, outside-click close, Escape close, arrow-key navigation).

### 3. Tabs (rework of `TabBar.svelte` into the strip inside TitleBar)

- 28px tall chips, `min-width: 100px; max-width: 200px`, `border-radius: 8px`,
  12px font, 4px gaps, strip `padding-left: 10px`.
- Active: `--tab-active-bg` (`#dee1e6` light / `#2d2e30` dark), default text
  color; inactive: muted text, hover `--color-neutral-muted` wash.
- Close button 18x18, opacity 0 until tab hover/active. Dirty tabs show an
  8px dot that is replaced by the X on hover. Middle-click closes.
- Overflow: hidden-scrollbar horizontal scroll; active tab scrolled into view
  when off-screen.

### 4. Editor toolbar (rework of `Toolbar.svelte`)

- The formatting group (bold, italic, heading, link, list, code, table) moves
  out of the window chrome into a 34px `EditorToolbar` bar rendered above the
  editor pane only (editor and split views), inside SplitView. Bottom border
  `var(--border)`, 28x28 buttons, 15px icons, existing handlers unchanged.
- The centered filename in the old toolbar is dropped (the active tab already
  shows it); the status bar keeps the saved/unsaved indicator.

### 5. Home view (rework of `HomeView.svelte`)

- Full-height centered column, `max-width: 800px`.
- Welcome line ("Welcome to Downbeat"), then action row: "Open File" primary
  (accent `#0969da` background, white text, 8px 20px padding, 6px radius,
  14px font) and "New File" secondary (subtle background, 1px border).
- "Recent files" section: centered 14px/600 heading, grid
  `repeat(auto-fit, minmax(220px, 220px))`, 12px gap. Card: subtle background,
  1px border, 8px radius, 12px 16px padding, file icon, 13px/500 ellipsized
  filename, 11px path at 50% opacity shown right-to-left so the end of long
  paths stays visible. Hover: muted background, accent border,
  `box-shadow: 0 4px 12px rgba(0,0,0,0.08)`. A remove-from-recents X appears
  top-right on hover; removing mutates the session store.
- Version tag bottom-center, 10px, 25% opacity (read from package.json version
  via a vite define or import).
- 200ms slide-up entrance for the sections.

### 6. Status bar (slim `StatusBar.svelte`)

- 22px tall, 12px font, items right-aligned, same content (Ln/Col, words,
  read time, bytes, saved state).

### 7. Palette and fonts

- `--toolbar-bg`: `#FDFDFD` light / `#181818` dark (window canvas).
- New vars: `--tab-active-bg` (#dee1e6 / #2d2e30), `--accent` (#0969da /
  #4390fc), `--hover-wash` (rgba(51,54,56,0.05) / rgba(255,255,255,0.05)).
- Update `src/app.css` static rules AND `src/lib/theme/themes.ts` PRESETS
  (they must stay mirrored).
- UI font: system stack ("Segoe UI Variable Display", "Segoe UI", system-ui,
  -apple-system, sans-serif); chrome text 12px, menus 13px.

### 8. Icons

Extend `icons.ts` (16x16, stroke, currentColor) with: home/app glyph,
kebab (3 dots), plus (new tab), minimize/maximize/close window glyphs
(12x12 render size), undo/history not needed. Existing icons cover the rest.

### 9. App.svelte wiring

- Replace the three chrome components with `TitleBar` + keep `StatusBar`.
  `HomeView` and `SplitView` fill the rest of the column unchanged.
- Zen CSS selectors in app.css update from `.toolbar/.menubar/.tabbar` to the
  new `.titlebar` class.
- All props/handlers currently passed to MenuBar/Toolbar/TabBar route into
  TitleBar (it internally composes the file menu, kebab, tabs, and cluster).
- `error-bar` stays as-is at the top of the column.

## Left to the builder

- Exact dropdown styling details (shadow, min-width) may follow the existing
  MenuBar menu styles.
- Whether the toolbar cluster also shows quick-open/search on the bar vs
  kebab (kebab is fine; shortcuts Ctrl+P / Ctrl+Shift+P remain the primary
  path).
- Tooltip text (plain `title` attributes are acceptable in v1).
- The tab strip's empty trailing area may double as the drop target visual
  for drag-drop open (existing behavior is window-wide; no change required).

## Verification

- `npm run check` and `npm run test` pass.
- Manual: `npm run tauri dev` on the dev machine's Wayland session — frameless
  row renders, drag moves the window, double-click maximizes, min/max/close
  work, edge-resize works (compositor-dependent; report if flaky), tabs scroll
  and close, + opens a new tab, file menu and kebab actions all work, zen mode
  hides the row but the 6px drag strip still moves the window, systemTitleBar
  toggle applies live to all open windows with no launch flicker, home view
  shows recent cards and remove buttons, dark/light themes correct.
