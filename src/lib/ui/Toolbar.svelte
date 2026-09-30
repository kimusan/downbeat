<script lang="ts">
  import type { EditorTheme } from '../editor/monacoSetup';
  import type { ViewMode } from './types';

  let {
    path,
    dirty,
    theme,
    view,
    onOpen,
    onSave,
    onSaveAs,
    onTheme,
    onView,
  } = $props<{
    path: string | null;
    dirty: boolean;
    theme: EditorTheme;
    view: ViewMode;
    onOpen: () => void;
    onSave: () => void;
    onSaveAs: () => void;
    onTheme: (t: EditorTheme) => void;
    onView: (v: ViewMode) => void;
  }>();

  const modes: ViewMode[] = ['editor', 'split', 'preview'];
  const fileName = $derived(path ? path.split(/[\\/]/).pop() : '');
</script>

<div class="toolbar">
  <button onclick={onOpen}>Open</button>
  <button onclick={onSave} disabled={!dirty && !!path}>Save</button>
  <button onclick={onSaveAs}>Save As</button>
  <span class="spacer"></span>
  {#if path}<span class="title" title={path}>{dirty ? '• ' : ''}{fileName}</span>{/if}
  <div class="modes" role="group" aria-label="View mode">
    {#each modes as m}
      <button class:active={view === m} onclick={() => onView(m)}>{m}</button>
    {/each}
  </div>
  <button class="theme" onclick={() => onTheme(theme === 'dark' ? 'light' : 'dark')}>
    {theme === 'dark' ? 'light' : 'dark'}
  </button>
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
  button { cursor: pointer; padding: 4px 10px; }
  button:disabled { opacity: 0.5; cursor: default; }
</style>
