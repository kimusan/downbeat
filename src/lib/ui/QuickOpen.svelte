<script lang="ts">
  import { filterByFuzzy } from './fuzzy';

  type Item = { id: string; label: string; hint?: string };

  let { open, items, onSelect, onClose } = $props<{
    open: boolean;
    items: Item[];
    onSelect: (item: Item) => void;
    onClose: () => void;
  }>();

  let inputEl = $state<HTMLInputElement | null>(null);
  let query = $state('');
  let cursor = $state(0);

  const filtered = $derived(filterByFuzzy<Item>(query, items, (i) => i.label));

  // Re-open starts from a clean slate.
  $effect(() => {
    void open;
    if (open) {
      query = '';
      cursor = 0;
    }
  });

  // Auto-focus the input when the dialog opens.
  $effect(() => {
    if (!open) return;
    const t = setTimeout(() => { inputEl?.focus(); }, 0);
    return () => clearTimeout(t);
  });

  // Escape closes, but only while open. Document-level (like Settings.svelte)
  // and stopPropagation so it does not also hit the window-level Escape handler.
  $effect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  function onInputKey(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault();
      const item = filtered[cursor];
      if (item) onSelect(item);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filtered.length > 0) cursor = (cursor + 1) % filtered.length;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filtered.length > 0) cursor = (cursor - 1 + filtered.length) % filtered.length;
    }
  }
</script>

{#if open}
  <div class="overlay">
    <button type="button" class="backdrop" onclick={onClose} aria-label="Close quick open"></button>
    <div class="card" role="dialog" aria-modal="true" aria-label="Quick open">
      <input
        bind:this={inputEl}
        class="field"
        type="text"
        role="combobox"
        aria-label="Filter files"
        aria-autocomplete="list"
        aria-expanded="true"
        aria-controls="quick-open-list"
        placeholder="Jump to file…"
        value={query}
        oninput={(e) => {
          query = e.currentTarget.value;
          cursor = 0;
        }}
        onkeydown={onInputKey}
      />
      {#if filtered.length > 0}
        <ul id="quick-open-list" class="list" role="listbox" aria-label="Files">
          {#each filtered as item, i (item.id)}
            <li
              class={i === cursor ? 'active' : ''}
              role="option"
              aria-selected={i === cursor}
              onclick={() => onSelect(item)}
              onkeydown={(e) => { if (e.key === 'Enter') onSelect(item); }}
              onmouseenter={() => (cursor = i)}
            >
              <span class="label">{item.label}</span>
              {#if item.hint}<span class="hint">{item.hint}</span>{/if}
            </li>
          {/each}
        </ul>
      {:else}
        <p class="empty">No matching files</p>
      {/if}
    </div>
  </div>
{/if}

<style>
  .overlay {
    position: fixed;
    inset: 0;
    z-index: 100;
    display: flex;
    justify-content: center;
    align-items: flex-start;
    padding: 10vh 24px 24px;
    box-sizing: border-box;
  }
  /* Lightbox pattern (Settings.svelte): a real button behind the card.
     Clicks outside the card land on it and close the overlay. */
  .backdrop {
    position: absolute;
    inset: 0;
    border: 0;
    padding: 0;
    background: rgba(0, 0, 0, 0.45);
    cursor: default;
  }
  .card {
    position: relative;
    width: min(560px, 100%);
    max-height: min(440px, 75vh);
    overflow: hidden;
    display: flex;
    flex-direction: column;
    background: var(--toolbar-bg, #f6f8fa);
    color: inherit;
    border: 1px solid var(--border, #d0d7de);
    border-radius: 8px;
    box-shadow: 0 12px 32px rgb(0 0 0 / 0.25);
  }
  .field {
    width: 100%;
    box-sizing: border-box;
    font-size: 14px;
    font-family: inherit;
    padding: 10px 12px;
    border: 0;
    border-bottom: 1px solid var(--border, #d0d7de);
    background: transparent;
    color: inherit;
    outline: none;
  }
  .field::placeholder { color: var(--muted, #656d76); }
  .list {
    list-style: none;
    margin: 0;
    padding: 4px;
    overflow-y: auto;
  }
  .list li {
    display: flex;
    align-items: baseline;
    gap: 10px;
    padding: 6px 8px;
    border-radius: 6px;
    font-size: 13px;
    cursor: pointer;
  }
  .list li.active {
    background: var(--callout-note, #0969da);
    color: #fff;
  }
  .label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .hint {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 11px;
    color: var(--muted, #656d76);
  }
  .list li.active .hint { color: rgba(255, 255, 255, 0.8); }
  .empty {
    margin: 0;
    padding: 12px;
    font-size: 13px;
    color: var(--muted, #656d76);
  }
</style>
