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

<div class="tabbar" role="tablist" aria-label="Open documents">
  {#each tabs as tab (tab)}
    <div
      class="tab"
      role="tab"
      aria-selected={tab === active}
      class:active={tab === active}
      tabindex="0"
      onclick={() => onActivate(tab)}
      onkeydown={(e) => {
        // Only act when the tab itself is focused, not the inner close button.
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onActivate(tab); }
      }}
    >
      <span class="label">{tab.dirty ? '• ' : ''}{name(tab)}</span>
      <button class="close" aria-label={`Close ${name(tab)}`}
        onclick={(e) => { e.stopPropagation(); onClose(tab); }}>×</button>
    </div>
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
  .close {
    opacity: 0.5; padding: 0 2px; cursor: pointer;
    background: transparent; border: none; font: inherit; color: inherit; line-height: 1;
  }
  .close:hover { opacity: 1; }
</style>
