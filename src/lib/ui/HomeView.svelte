<script lang="ts">
  import type { RecentEntry } from '../tabs/session';
  import { icon } from './icons';

  let {
    recent,
    onOpen,
    onPick,
    onNew,
  } = $props<{
    recent: RecentEntry[];
    onOpen: (path: string) => void;
    onPick: () => void;
    onNew: () => void;
  }>();

  function name(p: string): string {
    return p.split(/[\\/]/).pop() ?? p;
  }
</script>

<div class="home">
  <div class="page">
    <h1>Welcome to Downbeat</h1>
    <p class="subtitle">Open a file or start a new one.</p>
    <div class="actions">
      <button class="primary" onclick={onPick}>{@html icon('folder')}Open file</button>
      <button onclick={onNew}>{@html icon('file-plus')}New file</button>
    </div>
    {#if recent.length > 0}
      <h2>Recent files</h2>
      <ul class="recent">
        {#each recent as r (r.path)}
          <li>
            <button class="row" onclick={() => onOpen(r.path)} title={r.path}>
              <span class="icon">{@html icon('folder')}</span>
              <span class="text">
                <span class="name">{name(r.path)}</span>
                <span class="path">{r.path}</span>
              </span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</div>

<style>
  .home {
    flex: 1; display: flex; align-items: center; justify-content: center;
    padding: 24px; overflow-y: auto;
  }
  .page {
    display: flex; flex-direction: column; align-items: center;
    width: 100%; max-width: 640px; gap: 16px;
  }
  h1 { font-size: 28px; margin: 0; font-weight: 600; }
  .subtitle { margin: 0; font-size: 14px; color: var(--muted, #656d76); }
  .actions { display: flex; gap: 8px; }
  .actions button {
    cursor: pointer; padding: 6px 14px; border: 1px solid var(--border, #d0d7de);
    border-radius: 6px; background: transparent; font-size: 13px;
    display: flex; align-items: center; gap: 8px;
  }
  .actions button.primary { background: var(--border, #d0d7de); }
  h2 {
    font-size: 12px; font-weight: 600; letter-spacing: 0.4px; text-transform: uppercase;
    color: var(--muted, #656d76); align-self: flex-start; margin: 12px 0 0;
  }
  .recent {
    display: flex; flex-direction: column; width: min(560px, 100%);
    border: 1px solid var(--border, #d0d7de); border-radius: 8px; overflow: hidden;
    list-style: none; margin: 0; padding: 0;
  }
  .recent li { display: flex; }
  .recent button {
    display: flex; align-items: center; gap: 10px;
    width: 100%; padding: 8px 12px; cursor: pointer; text-align: left;
    border: none; border-bottom: 1px solid var(--border, #d0d7de);
    border-radius: 0; background: transparent; font-size: 13px;
  }
  .recent li:last-child button { border-bottom: none; }
  .recent button:hover { background: rgba(127, 127, 127, 0.08); }
  .icon { flex-shrink: 0; display: flex; align-items: center; }
  .text {
    display: flex; flex-direction: column; gap: 2px; min-width: 0;
    overflow: hidden; flex: 1;
  }
  .name { font-size: 13px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .path { font-size: 11px; color: var(--muted, #656d76); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  :global(html[data-theme='dark']) .recent button:hover { background: rgba(139, 148, 158, 0.1); }
</style>
