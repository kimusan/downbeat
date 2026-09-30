<script lang="ts">
  import type { TabModel } from '../tabs/TabModel.svelte';

  let {
    tabs,
    active,
    onActivate,
    onClose,
  } = $props<{
    tabs: TabModel[];
    active: TabModel | null;
    onActivate: (tab: TabModel) => void;
    onClose: (tab: TabModel) => void;
  }>();

  function name(t: TabModel): string {
    if (t.path) return t.path.split(/[\\/]/).pop() ?? t.path;
    return 'Untitled';
  }
</script>

<div class="tabbar">
  {#each tabs as tab (tab)}
    <button
      class="tab"
      class:active={tab === active}
      onclick={() => onActivate(tab)}
    >
      <span class="label">{tab.dirty ? '• ' : ''}{name(tab)}</span>
      <span class="close" role="button" aria-label="Close tab" tabindex="0"
        onclick={(e) => { e.stopPropagation(); onClose(tab); }}
        onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onClose(tab); } }}>×</span>
    </button>
  {/each}
</div>

<style>
  .tabbar {
    display: flex; align-items: stretch; gap: 2px; padding: 4px 8px 0;
    border-bottom: 1px solid var(--border, #d0d7de);
    background: var(--toolbar-bg, #f6f8fa); overflow-x: auto;
  }
  :global(html[data-theme='dark']) .tabbar { background: #161b22; }
  .tab {
    display: flex; align-items: center; gap: 6px; border: none;
    border-top: 2px solid transparent; background: transparent;
    padding: 6px 10px; cursor: pointer; font-size: 12px; white-space: nowrap;
  }
  .tab.active { border-top-color: var(--muted, #656d76); }
  .label { max-width: 180px; overflow: hidden; text-overflow: ellipsis; }
  .close { opacity: 0.5; padding: 0 2px; }
  .close:hover { opacity: 1; }
</style>
