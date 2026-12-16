<script lang="ts">
  import type { RecentEntry } from '../tabs/session';
  import { icon } from './icons';

  let {
    recent,
    onOpen,
    onPick,
    onNew,
    onRemove = () => {},
  } = $props<{
    recent: RecentEntry[];
    onOpen: (path: string) => void;
    onPick: () => void;
    onNew: () => void;
    onRemove?: (path: string) => void;
  }>();

  function name(p: string): string {
    return p.split(/[\\/]/).pop() ?? p;
  }
</script>

<div class="home">
  <div class="page">
    <p class="welcome">Welcome to Downbeat</p>
    <div class="actions-row">
      <button class="primary" onclick={onPick}>{@html icon('folder')}Open File</button>
      <button class="secondary" onclick={onNew}>{@html icon('file-plus')}New File</button>
    </div>
    {#if recent.length > 0}
      <section class="recent-section">
        <h3>Recent files</h3>
        <div class="grid">
          {#each recent as r (r.path)}
            <div class="card-wrap">
              <button class="card" onclick={() => onOpen(r.path)} title={r.path}>
                <span class="file-icon">{@html icon('file-plus')}</span>
                <span class="text">
                  <span class="name">{name(r.path)}</span>
                  <span class="path" dir="rtl">{r.path}</span>
                </span>
              </button>
              <button
                class="remove"
                aria-label={`Remove ${name(r.path)} from recent files`}
                onclick={(e) => { e.stopPropagation(); onRemove(r.path); }}
              >{@html icon('close')}</button>
            </div>
          {/each}
        </div>
      </section>
    {:else}
      <p class="empty">No recent files yet</p>
    {/if}
    <p class="version">v{__APP_VERSION__}</p>
  </div>
</div>

<style>
  .home {
    flex: 1; display: flex; align-items: center; justify-content: center;
    padding: 24px; overflow-y: auto;
  }
  .page {
    display: flex; flex-direction: column; align-items: center;
    width: 100%; max-width: 800px;
    animation: slideUp 200ms ease-out;
  }
  @keyframes slideUp {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .welcome { margin: 0; font-size: 16px; }
  .actions-row { display: flex; gap: 12px; margin-top: 20px; }
  .actions-row button {
    display: flex; align-items: center; gap: 8px;
    padding: 8px 20px; border-radius: 6px;
    font-size: 14px; font-weight: 500; cursor: pointer;
  }
  .actions-row button :global(svg) { width: 16px; height: 16px; }
  .primary {
    border: none; background: var(--accent, #0969da); color: #ffffff;
  }
  .secondary {
    border: 1px solid var(--border, #d0d7de);
    background: var(--hover-wash, rgba(51,54,56,0.05)); color: inherit;
  }
  .recent-section { margin-top: 60px; width: 100%; display: flex; flex-direction: column; align-items: center; }
  .recent-section h3 { font-size: 14px; font-weight: 600; margin: 0 0 16px; }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 220px));
    gap: 12px; justify-content: center; width: 100%;
  }
  .card-wrap { position: relative; }
  .card {
    position: relative;
    display: flex; align-items: center; gap: 12px;
    width: 100%;
    padding: 12px 16px; text-align: left;
    background: var(--hover-wash, rgba(51,54,56,0.05));
    border: 1px solid var(--border, #d0d7de);
    border-radius: 8px; cursor: pointer;
    color: inherit; font: inherit;
    transition: border-color 150ms, box-shadow 150ms, transform 100ms;
  }
  .card:hover {
    border-color: var(--accent, #0969da);
    box-shadow: 0 4px 12px rgba(0,0,0,0.08);
  }
  .card:active { transform: scale(0.98); }
  .file-icon { display: flex; flex-shrink: 0; opacity: 0.6; }
  .file-icon :global(svg) { width: 24px; height: 24px; }
  .text { display: flex; flex-direction: column; gap: 2px; min-width: 0; overflow: hidden; }
  .name { font-size: 13px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .path {
    font-size: 11px; opacity: 0.5;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    direction: rtl; text-align: left;
  }
  .remove {
    position: absolute; top: 6px; right: 6px;
    display: flex; align-items: center; justify-content: center;
    width: 18px; height: 18px; padding: 0; border: none; border-radius: 4px;
    background: transparent;
    opacity: 0; cursor: pointer; color: var(--muted, #656d76);
  }
  .remove :global(svg) { width: 10px; height: 10px; }
  .card-wrap:hover .remove, .remove:focus-visible { opacity: 0.8; }
  .remove:hover { opacity: 1; background: var(--hover-wash, rgba(51,54,56,0.05)); }
  .empty { margin-top: 60px; font-size: 14px; opacity: 0.5; }
  .version { position: fixed; bottom: 10px; left: 0; right: 0; text-align: center; font-size: 10px; opacity: 0.25; margin: 0; pointer-events: none; }
</style>
