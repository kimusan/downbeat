<script lang="ts">
  import type { TabModel } from '../tabs/TabModel.svelte';
  import { icon } from './icons';

  let {
    tabs,
    active,
    onActivate,
    onClose,
    onNew,
    draggable = true,
  } = $props<{
    tabs: TabModel[];
    active: TabModel | null;
    onActivate: (tab: TabModel) => void;
    onClose: (tab: TabModel) => void;
    onNew: () => void;
    draggable?: boolean;
  }>();

  let strip = $state<HTMLDivElement | null>(null);

  function name(t: TabModel): string {
    if (t.path) return t.path.split(/[\\/]/).pop() ?? t.path;
    return 'Untitled';
  }

  // Wheel anywhere over the strip scrolls it sideways; the strip itself never
  // scrolls vertically.
  function onWheel(e: WheelEvent) {
    if (!strip) return;
    if (e.deltaY !== 0 && strip.scrollWidth > strip.clientWidth) {
      strip.scrollLeft += e.deltaY;
      e.preventDefault();
    }
  }

  // Keep the active tab in view, but only when it is actually off-screen.
  $effect(() => {
    const t = active;
    const el = strip;
    if (!t || !el) return;
    const tab = el.querySelector<HTMLElement>(`[data-tab="${t.id}"]`);
    if (!tab) return;
    const left = tab.offsetLeft;
    const right = left + tab.offsetWidth;
    if (left < el.scrollLeft) el.scrollTo({ left: left - 8, behavior: 'smooth' });
    else if (right > el.scrollLeft + el.clientWidth) {
      el.scrollTo({ left: right - el.clientWidth + 8, behavior: 'smooth' });
    }
  });
</script>

<div class="tabstrip" bind:this={strip} role="tablist" aria-label="Open documents" onwheel={onWheel}>
  {#each tabs as tab (tab)}
    <div
      class="tab"
      role="tab"
      aria-selected={tab === active}
      class:active={tab === active}
      data-tab={tab.id}
      tabindex="0"
      onclick={() => onActivate(tab)}
      onauxclick={(e) => { if (e.button === 1) { e.preventDefault(); onClose(tab); } }}
      onkeydown={(e) => {
        // Only act when the tab itself is focused, not the inner close button.
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onActivate(tab); }
      }}
    >
      <span class="label">{name(tab)}</span>
      {#if tab.dirty}
        <span class="dot" aria-hidden="true"></span>
      {/if}
      <button
        class="close"
        aria-label={`Close ${name(tab)}`}
        onclick={(e) => { e.stopPropagation(); onClose(tab); }}
      >{@html icon('close')}</button>
    </div>
  {/each}
  <button class="newtab" onclick={onNew} aria-label="New tab" title="New tab">{@html icon('plus')}</button>
</div>
<div class="drag-fill" data-tauri-drag-region={draggable ? '' : undefined}></div>

<style>
  .tabstrip {
    display: flex; align-items: center; gap: 4px;
    padding-left: 10px;
    overflow-x: auto; overflow-y: hidden;
    scrollbar-width: none;
    min-width: 0;
  }
  .tabstrip::-webkit-scrollbar { display: none; }
  .drag-fill { flex: 1; align-self: stretch; }
  .tab {
    display: flex; align-items: center; gap: 4px;
    height: 28px; min-width: 100px; max-width: 200px;
    border-radius: 8px; border: none; padding: 0 4px 0 12px;
    cursor: pointer; font-size: 12px; white-space: nowrap;
    color: var(--muted, #656d76);
    transition: background 250ms cubic-bezier(0.05, 0.95, 0.05, 0.95);
  }
  .tab:hover { background: var(--hover-wash, rgba(51,54,56,0.05)); }
  .tab.active { background: var(--tab-active-bg, #dee1e6); color: inherit; }
  .label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .dot {
    width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0;
    background: currentColor; opacity: 0.7;
  }
  .tab:hover .dot { display: none; }
  .close {
    display: flex; align-items: center; justify-content: center;
    width: 18px; height: 18px; flex-shrink: 0;
    padding: 0; border: none; border-radius: 4px;
    background: transparent; color: inherit; cursor: pointer;
    opacity: 0;
  }
  .close :global(svg) { width: 10px; height: 10px; }
  .tab:hover .close, .tab.active .close { opacity: 0.7; }
  .close:hover { opacity: 1 !important; background: var(--hover-wash, rgba(51,54,56,0.05)); }
  .newtab {
    display: flex; align-items: center; justify-content: center;
    width: 28px; height: 28px; flex-shrink: 0;
    padding: 0; border: none; border-radius: 4px;
    background: transparent; color: var(--muted, #656d76); cursor: pointer;
  }
  .newtab :global(svg) { width: 14px; height: 14px; }
  .newtab:hover { background: var(--hover-wash, rgba(51,54,56,0.05)); color: inherit; }
</style>
