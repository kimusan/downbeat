<script lang="ts">
  import { icon } from './icons';
  import type { EditorTheme } from '../editor/monacoSetup';
  import type { ViewMode } from './types';

  let {
    path,
    dirty,
    theme,
    activeView,
    hasTab,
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
  <span class="spacer"></span>
  {#if path}<span class="title" title={path}>{dirty ? '• ' : ''}{path.split(/[\\/]/).pop()}</span>{/if}
  <span class="spacer"></span>
  <div class="modes" role="group" aria-label="View mode" class:disabled={!hasTab}>
    {#each modes as m}
      <button class:active={activeView === m} onclick={() => onView(m)}>{m}</button>
    {/each}
  </div>
  <button class="iconbtn theme" onclick={() => onTheme(theme === 'dark' ? 'light' : 'dark')} title="Toggle theme">
    {@html icon(theme === 'dark' ? 'sun' : 'moon')}
  </button>
  <button class="iconbtn" onclick={onZoomOut} title="Zoom out" disabled={zoomPct <= 80}>{@html icon('zoom-out')}</button>
  <button class="zoom" title="Reset zoom" onclick={onResetZoom}>{zoomPct}%</button>
  <button class="iconbtn" onclick={onZoomIn} title="Zoom in" disabled={zoomPct >= 160}>{@html icon('zoom-in')}</button>
  <button class="iconbtn" class:active={zen} onclick={onZen} title="Zen mode (Esc to exit)">{@html icon('list-tree')}</button>
  <button class="iconbtn" class:active={showToc} onclick={onToggleToc} title="Table of contents">{@html icon('panel')}</button>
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
  .iconbtn { display: flex; align-items: center; }
  button { cursor: pointer; padding: 4px 10px; }
  button.active { background: var(--border, #d0d7de); }
  button:disabled { opacity: 0.5; cursor: default; }
</style>
