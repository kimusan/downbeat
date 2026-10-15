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
    onBold,
    onItalic,
    onHeading,
    onLink,
    onList,
    onCode,
    onTable,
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
    onBold: () => void;
    onItalic: () => void;
    onHeading: () => void;
    onLink: () => void;
    onList: () => void;
    onCode: () => void;
    onTable: () => void;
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
  {#if hasTab}
    <span class="format-sep"></span>
    <div class="format" role="group" aria-label="Formatting">
      <button class="iconbtn" onclick={onBold} title="Bold">{@html icon('bold')}</button>
      <button class="iconbtn" onclick={onItalic} title="Italic">{@html icon('italic')}</button>
      <button class="iconbtn" onclick={onHeading} title="Heading">{@html icon('heading')}</button>
      <button class="iconbtn" onclick={onLink} title="Link">{@html icon('link')}</button>
      <button class="iconbtn" onclick={onList} title="List">{@html icon('list')}</button>
      <button class="iconbtn" onclick={onCode} title="Code">{@html icon('code')}</button>
      <button class="iconbtn" onclick={onTable} title="Table">{@html icon('table')}</button>
    </div>
  {/if}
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
  .format { display: flex; gap: 2px; }
  .format-sep { width: 1px; height: 18px; background: var(--border, #d0d7de); }
</style>
