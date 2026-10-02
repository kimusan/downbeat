<script lang="ts">
  let { items, activeLine, onSelect } = $props<{
    items: { line: number; text: string; level: number }[];
    activeLine: number | null;
    onSelect: (line: number) => void;
  }>();
</script>

{#if items.length > 0}
  <nav class="toc" aria-label="Table of contents">
    <div class="toc-title">Contents</div>
    {#each items as item}
      <button
        class="item"
        style="padding-left: {8 + (item.level - 1) * 12}px"
        class:active={item.line === activeLine}
        onclick={() => onSelect(item.line)}
      >{item.text}</button>
    {/each}
  </nav>
{/if}

<style>
  .toc {
    position: absolute; top: 12px; right: 12px; z-index: 10;
    width: 220px; max-height: calc(100% - 24px); overflow-y: auto;
    background: var(--toolbar-bg, #f6f8fa);
    border: 1px solid var(--border, #d0d7de); border-radius: 8px;
    padding: 6px; font-size: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.12);
  }
  :global(html[data-theme='dark']) .toc { background: #161b22; }
  .toc-title { font-weight: 600; padding: 4px 8px; color: var(--muted, #656d76); }
  .item { display: block; width: 100%; text-align: left; border: none; background: transparent;
    padding: 3px 8px; cursor: pointer; border-radius: 4px; color: inherit; }
  .item:hover { background: var(--border, #d0d7de); }
  .item.active { font-weight: 600; }
</style>
