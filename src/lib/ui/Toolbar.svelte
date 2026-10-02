<script lang="ts">
  import type { EditorTheme } from '../editor/monacoSetup';
  import type { ViewMode } from './types';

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
    zoomPct,
    onZoomIn,
    onZoomOut,
    onResetZoom,
    zen,
    onZen,
    showToc,
    onToggleToc,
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
    zoomPct: number;
    onZoomIn: () => void;
    onZoomOut: () => void;
    onResetZoom: () => void;
    zen: boolean;
    onZen: () => void;
    showToc: boolean;
    onToggleToc: () => void;
  }>();

  const modes: ViewMode[] = ['editor', 'split', 'preview'];
</script>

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
  <button onclick={onZoomOut} title="Zoom out" disabled={zoomPct <= 80}>-</button>
  <button class="zoom" title="Reset zoom" onclick={onResetZoom}>{zoomPct}%</button>
  <button onclick={onZoomIn} title="Zoom in" disabled={zoomPct >= 160}>+</button>
  <button class:active={zen} onclick={onZen} title="Zen mode (Esc to exit)">zen</button>
  <button class:active={showToc} onclick={onToggleToc} title="Table of contents">toc</button>
</div>

<style>
  .toolbar {
    display: flex; align-items: center; gap: 8px;
    padding: 6px 10px; border-bottom: 1px solid var(--border, #d0d7de);
    background: var(--toolbar-bg, #f6f8fa); font-size: 13px;
  }
  :global(html[data-theme='dark']) .toolbar { background: #161b22; }
  .spacer { flex: 1; }
  .title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 40%; }
  .modes { display: flex; border: 1px solid var(--border, #d0d7de); border-radius: 6px; overflow: hidden; }
  .modes button { border: none; background: transparent; padding: 4px 10px; cursor: pointer; }
  .modes button.active { background: var(--border, #d0d7de); }
  .modes.disabled { opacity: 0.5; pointer-events: none; }
  button { cursor: pointer; padding: 4px 10px; }
  button.active { background: var(--border, #d0d7de); }
  button:disabled { opacity: 0.5; cursor: default; }
</style>
