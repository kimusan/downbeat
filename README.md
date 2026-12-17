# Downbeat

A cross-platform, local-first markdown editor and viewer. Built with Tauri 2, Svelte 5, and the Monaco editor, the same editor that powers VS Code.

![Split view showing the markdown source on the left and the rendered preview on the right](docs/screenshots/split-view.png)

*Editing the bundled syntax reference in split view.*

Downbeat is a single window with a condensed 36px frameless title bar that holds tabs, menus, and window controls in one row. If you would rather have the system title bar, there is a setting for that. Dark theme by default, because of course.

## Features

**Editing**

- Monaco editor with optional vim keybindings, word wrap, and zoom from 80 to 160 percent (Ctrl + / - / 0, Ctrl + wheel, or a slider in settings)
- Split view (editor plus live preview), editor-only, and preview-only modes. The divider between editor and preview is draggable, its position is remembered per tab, and double-clicking it resets to 50/50
- Paste an image straight from the clipboard: the file is saved next to your document and the markdown reference is inserted where your cursor is
- Autosave, so a crash is annoying rather than tragic

**Preview**

- GitHub-flavored markdown, including tables, task lists, strikethrough, and footnotes
- Syntax-highlighted code blocks via Shiki, math via KaTeX, and Mermaid diagrams
- Wikilink-style embeds of other markdown files with `![[filename]]` syntax
- Scroll sync between editor and preview, heading folding in both panes, and a table-of-contents panel
- Custom CSS for preview styling, if the defaults are not to your taste

![Preview-only mode showing a fully rendered markdown document](docs/screenshots/preview-mode.png)

*Preview-only mode, for when the writing is done and it just needs reading.*

**Getting around**

- Multiple tabs and multiple windows; session restore reopens your tabs, view modes, and split ratios
- Command palette (Ctrl+Shift+P), quick open (Ctrl+P), and a zen mode that clears everything away, Esc brings it back
- Home view with recent-file cards, reachable from the home button in the title bar
- Export as standalone HTML, or Print / Save as PDF

![The home view showing recent files as cards](docs/screenshots/home-view.png)

*The home view. Your recent documents, one click away.*

## Installation

Get the latest installer from the [releases page](https://github.com/kimusan/downbeat/releases). File names look like this:

| Platform | File |
| --- | --- |
| Windows (installer) | `Downbeat_0.1.X_x64-setup.exe` |
| Windows (MSI) | `Downbeat_0.1.X_x64_en-US.msi` |
| Windows (portable) | `Downbeat_v0.1.X_x64_portable.zip` |
| Linux (deb) | `Downbeat_0.1.X_amd64.deb` |
| Linux (rpm) | `Downbeat-0.1.X-1.x86_64.rpm` |
| Linux (AppImage) | `Downbeat_0.1.X_amd64.AppImage` |

The portable zip needs WebView2, which Windows 10 and 11 already include. It also ships `register-md.cmd`: run it once (no admin needed) and Downbeat appears in "Open with" for `.md` files, ready to be picked as the default.

Downbeat checks for newer releases at startup. On the Windows installers and the Linux AppImage it updates itself in place, and updates are signed. Users of the deb, rpm, and portable builds get a toast with a download link instead. You will not be visiting the releases page often.

## Development

Prerequisites are Rust, Node.js, and on Linux the webkit2gtk libraries; this is the standard Tauri setup. Then:

```bash
npm install
npm run tauri dev
```

Tests run on vitest with `npm test`, and `npm run check` handles type-checking.

## The name

It started with MarkDOWN. Keep the down, keep falling, and you land on downbeat: in music, the beat a conductor marks with a downward stroke, the one that says a bar is beginning. A word for the start of something, with some calm attached. That is the whole story. It took less time than this paragraph did.

The logo says the same thing in two strokes: an M for markdown, and a down arrow for the downbeat. White on black, nothing else.

## License

MIT. See [LICENSE](LICENSE).

---

Downbeat is written by Kim Schulz ([kim@schulz.dk](mailto:kim@schulz.dk), [schulz.dk](https://schulz.dk)).
