# Downbeat

A cross-platform markdown viewer and editor built with Tauri 2, Svelte 5, and Monaco.

## Development

Prerequisites: Rust, Node.js, and the Linux webview2gtk libraries (see the project's Tauri setup).

```bash
npm install
npm run tauri dev
```

## Scripts

- `npm run dev` — frontend only (Vite)
- `npm run check` — svelte-check
- `npm run test` — vitest
- `npm run build` — production frontend build
- `npm run tauri dev` — run the full app
- `npm run tauri build` — build the desktop bundle
