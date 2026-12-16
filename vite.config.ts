import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'
import path from 'node:path'
import pkg from './package.json' with { type: 'json' }

// https://vite.dev/config/
export default defineConfig({
  plugins: [svelte()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  resolve: {
    alias: [
      {
        // monaco-vim 0.4.4 was built against monaco 0.33 (no `exports` map) and
        // deep-imports 'monaco-editor/esm/vs/...'. monaco 0.57 added a strict
        // exports map ("./*" -> "./esm/vs/*") that rewrites those specifiers to
        // a doubled, nonexistent path, so the build can't resolve them. Point
        // them straight at the on-disk files. All 34 paths exist in 0.57; this
        // is a resolution fix, not a version workaround. Drop it if monaco-vim
        // ever ships a monaco-0.57-exports-compatible build.
        find: /^monaco-editor\/esm\/vs\//,
        replacement: path.resolve(import.meta.dirname, 'node_modules/monaco-editor/esm/vs') + '/',
      },
    ],
  },
})
