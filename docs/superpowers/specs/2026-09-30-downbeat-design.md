# Downbeat Design

A modern, sleek, and fast Markdown viewer and editor, built as a desktop app
for Windows, Linux, and macOS. Ships as a portable single executable for
Windows and as installer builds for all platforms.

## Goals

- Fast startup and a light footprint. Open a file and be reading or editing
  within a second.
- High fidelity Markdown rendering with strong code highlighting, both in the
  editor and the rendered preview.
- Split view with live update and line for line scroll sync when both panes
  are shown.
- A portable Windows build (a single executable that runs from anywhere)
  alongside installers for all platforms.
- No telemetry, no accounts, local first.

## Non goals

- Not an IDE. No folder tree, no project workspace, no build tools.
- Not a corpus tool. No backlinks panel or link graph.
- No cloud sync, no collaboration, no accounts.
- No Markdown linting.

## Technology stack

| Layer        | Choice                        | Notes                                             |
| ------------ | ----------------------------- | ------------------------------------------------- |
| Shell        | Tauri 2 (Rust)                | Native windowing, file I/O, small binary.         |
| Frontend     | Svelte 5 + Vite               | Fine grained reactivity suits live update, sync.  |
| Editor core  | Monaco                        | VS Code editor. TextMate grammar for Markdown.    |
| Preview      | remark / rehype pipeline      | unified based, plugin driven. See pipeline.       |
| Code color   | shiki                         | Theme matched between editor and preview.         |
| Math         | KaTeX                         | via rehype-katex.                                 |
| Diagrams     | Mermaid                       | Rendered client side after HTML injection.        |
| State store  | tauri-plugin-store            | Settings and session persistence.                 |
| Update       | tauri-plugin-updater          | GitHub Releases, opt in check.                    |

Why Svelte: the two hardest parts of this app (live re render of the preview
as text changes, and line for line scroll sync between the editor and the
viewer) are exactly where fine grained reactivity removes an entire class of
re render bugs and boilerplate. The heavy lifting is done by framework
agnostic libraries (Monaco, shiki, KaTeX, Mermaid) that work the same in any
frontend, so the ecosystem trade off is small.

## Architecture

A single window shell loads the Svelte SPA. Multiple windows are additional
Tauri webview windows loading the same SPA with a startup argument naming the
tabs to own.

There is no server and no database. Persistence is a state JSON file (via
tauri-plugin-store) plus the user's Markdown files on disk.

All Markdown processing happens in the frontend. The editor and the viewer
share one pipeline, which is what keeps them consistent. Rust handles the
things a native shell is good at: file I/O, file watching, dialogs, printing,
window management, and self update.

Data flow:

```
file on disk
   |  (Rust open command)
   v
Svelte document state  <----  Monaco model (editable text)
   |
   |  (debounced ~100ms on model change)
   v
remark pipeline -> HTML
   v
preview pane (DOM)
```

Saving runs the reverse of the read path: Monaco model to state, then a Rust
write command. An external change is detected by a Rust watcher, emitted as a
`file-changed` event, and handled by the tab (silent reload if clean, prompt
if dirty).

## Markdown pipeline

remark / unified as the base, extended with:

- remark-gfm for tables, strikethrough, task lists, autolinks.
- remark-math + rehype-katex for math.
- remark-footnotes for footnotes.
- rehype-raw for embedded HTML.
- Custom remark plugins for the extended syntax:
  - Callouts, `> [!NOTE]`, `> [!WARNING]`, and friends.
  - Wikilinks, `[[File]]`.
  - Embeds, `![[File]]`.
- rehype-shiki for code block highlighting, theme matched to the editor.
- Mermaid blocks rendered client side after HTML injection, lazy loaded so
  they do not slow startup.

A rehype plugin stamps every block level element with its source line number.
This single detail powers three features at once: scroll sync, the table of
contents, and heading folding.

The preview is styled with GitHub-like CSS.

## Editor and scroll sync

Monaco with a custom TextMate grammar extending the Markdown grammar to cover
callouts, wikilinks, and embeds. This is what gives the editor real syntax
coloring across the full syntax, not just headings, bold, and code.

- monaco-vim for Vim mode, toggleable in settings.
- A formatting toolbar and keyboard shortcuts wrap Monaco actions for bold,
  italic, headings, links, and tables.
- Link completion: after a heading line, typing `[` on the following line
  completes to the heading's anchor `(#slug)`.

Scroll sync is bidirectional and line for line. On a scroll in either pane,
Downbeat finds the line at the viewport top and drives the other pane's
position to match. A driver lock prevents feedback loops: the pane being
driven does not re trigger the sync. Scrolling the driven pane takes over
control, so the user is never trapped.

Live update debounces the re parse to about 100ms on model change and does a
full preview re render. The document sizes targeted here parse in single
digit milliseconds, so a full re render is fast and keeps the line to element
mapping correct without incremental update complexity.

## Rust core (Tauri commands)

- File I/O: open, save, save as, and write pasted images to a sidecar asset
  folder next to the document.
- Native open and save dialogs.
- File watching via the notify crate, emitting `file-changed` events to the
  frontend.
- Window management: spawn a window, move a tab to a new window, window tags
  (a label shown in the title bar), and restoring the window layout per
  session.
- Print to PDF through the webview print API with a dedicated print
  stylesheet.
- Plugins: store (settings and session), updater (GitHub Releases), opener
  (links open in the default browser).

Error handling: missing or unreadable files surface as friendly dialogs. An
unsaved changes guard runs on tab switch, window close, and before replacing
a file whose on disk contents changed.

## Documents, tabs, and session

- Tabs per window. Each tab remembers its path, dirty flag, scroll and
  selection anchors, and its pane layout (editor only, viewer only, split,
  and the split ratio).
- A Home view lists recent files and pinned tags. A tag is a named group of
  files that reopens the whole group in one window.
- The session autosaves (debounced) to the store and restores on launch.
- An external change while a document is open reloads silently if the tab is
  clean, and prompts if it has unsaved edits.

## Navigation and quick access

- Quick open: a Ctrl+P fuzzy file picker over recent files and folders that
  have been opened.
- Command palette: a Ctrl+Shift+P fuzzy box over files, tabs, views, and
  settings.
- Wikilink navigation: `[[File]]` and `![[File]]` resolve to real files, and
  clicking one in the preview opens it.
- Status bar: cursor line and column, word count, reading time, file size,
  and an unsaved changes indicator.

## Themes, settings, and export

- A theme engine built on CSS custom properties. Bundled light and dark
  themes plus a follow system option.
- VS Code theme import: parse a theme JSON file, then generate the CSS
  variables for the viewer and a Monaco theme object from the same source, so
  editor and preview always match.
- Custom CSS: a settings textarea whose CSS is appended to the preview and
  inlined into HTML export.
- Settings cover the editor (Vim, word wrap, tab size, minimap), the preview
  (font family, font size, content zoom), themes, and behavior (autosave,
  file watching, spellcheck toggle).
- Export:
  - Standalone HTML with all CSS, the shiki theme, KaTeX CSS, and rendered
    Mermaid SVGs inlined, so the file works offline.
  - PDF through the system print dialog, with headings becoming PDF
    bookmarks.

## Rendering features

- GitHub styled rendering with syntax highlighting in code blocks.
- Math (KaTeX) and diagrams (Mermaid).
- A table of contents that tracks the current heading as you scroll.
- Folding by heading.
- A Zen mode that hides everything but the current pane.
- Content zoom and custom typography.
- Image lightbox: click a preview image to zoom.
- Callouts, wikilinks, and embeds alongside standard Markdown.

## Editing features

- Monaco editor with Markdown syntax highlighting across the full syntax.
- Vim support.
- Split view, kept in sync line for line.
- Heading completion for links.
- A customizable formatting toolbar.
- Paste an image straight into the document.
- Rich paste: clipboard HTML from a web page, Word, or Excel converts to
  Markdown before it lands in the editor.
- Drag files onto the window to open them.
- Native spellcheck, toggleable.

## Build order (phases)

Phase 1, core:

- Window shell, open and save.
- Monaco with the Markdown grammar.
- Preview pipeline for GFM, footnotes, math, and code highlighting.
- Split view, scroll sync, live update.
- Status bar with cursor position, word count, reading time, and unsaved
  indicator.
- Light and dark themes.

Phase 2, documents:

- Tabs, multiple windows, session restore.
- Home view with recent files.
- File watching, drag and drop open, image paste.
- Unsaved changes guards.

Phase 3, advanced rendering:

- Callouts, wikilinks, embeds.
- Mermaid, floating table of contents with active heading tracking.
- Heading folding, Zen mode, content zoom and typography.
- Image lightbox.

Phase 4, ship:

- Full theme system and VS Code theme import.
- Custom CSS, spellcheck toggle.
- Settings UI.
- HTML export and print to PDF with bookmarks.
- Vim mode, formatting toolbar.
- Quick open and command palette.
- Rich paste to Markdown.
- Self update and packaging with CI.

## Packaging

- Windows: NSIS installer and a portable single executable, both x64 and
  arm64. The portable build runs from any folder with no installation.
- macOS: universal DMG for Intel and Apple Silicon.
- Linux: AppImage as the primary portable format, plus .deb.
- CI on GitHub Actions: Windows built from Linux, macOS on a macOS runner,
  Linux from an ubuntu runner.
- No telemetry. The only network call is the opt in update check.

## Testing

- Vitest for the frontend:
  - Snapshot tests of the Markdown pipeline, one per syntax feature, asserting
    expected HTML.
  - Unit tests for the scroll sync line mapping.
  - Unit tests for the VS Code theme importer.
- Rust: unit tests for session and store logic, plus clippy and fmt in CI.
- A manual pass over the golden path at the end of each phase.
- A bundled `samples/markdown-syntax.md` that exercises every feature, which
  doubles as user documentation of the supported syntax.

## Repository layout

Standard Tauri shape:

```
downbeat/
  src/                      # Svelte frontend
    lib/
      editor/               # Monaco setup, grammar, toolbar, vim
      preview/              # remark pipeline, plugins, styling
      sync/                 # scroll sync logic
      theme/                # theme engine, VS Code import
      export/               # HTML export, PDF print
      tabs/                 # tab state, session, windows
      ui/                   # components: home, tocs, status bar, dialogs
    App.svelte
  src-tauri/                # Rust core
    src/
      main.rs
      commands/             # file I/O, watch, window, print
  samples/                  # markdown-syntax.md and friends
  docs/
  .github/workflows/        # build, test, release
```

## Open decisions (defaults assumed)

- UI language: English only for v1. Internationalization is a later addition.
- License: MIT.
- App identifier: `dev.downbeat`.
- Telemetry: none.

These defaults are chosen to keep v1 focused. Any of them can be revised
before implementation begins.
