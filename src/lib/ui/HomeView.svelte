<script lang="ts">
  import type { RecentEntry } from '../tabs/session';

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
  <h1>Downbeat</h1>
  <div class="actions">
    <button class="primary" onclick={onNew}>New file</button>
    <button onclick={onPick}>Open file...</button>
  </div>
  {#if recent.length > 0}
    <h2>Recent</h2>
    <ul class="recent">
      {#each recent as r (r.path)}
        <li onclick={() => onOpen(r.path)} title={r.path}>
          <span class="name">{name(r.path)}</span>
          <span class="path">{r.path}</span>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .home {
    flex: 1; display: flex; flex-direction: column; align-items: center;
    justify-content: center; gap: 16px; padding: 24px; overflow-y: auto;
  }
  h1 { font-size: 28px; margin: 0; font-weight: 600; }
  .actions { display: flex; gap: 8px; }
  button {
    cursor: pointer; padding: 6px 14px; border: 1px solid var(--border, #d0d7de);
    border-radius: 6px; background: transparent; font-size: 13px;
  }
  button.primary { background: var(--border, #d0d7de); }
  h2 { font-size: 13px; color: var(--muted, #656d76); align-self: flex-start; margin: 12px 0 0; }
  .recent {
    list-style: none; margin: 0; padding: 0; width: min(560px, 90%);
    border: 1px solid var(--border, #d0d7de); border-radius: 8px; overflow: hidden;
  }
  .recent li {
    display: flex; flex-direction: column; padding: 8px 12px; cursor: pointer;
    border-bottom: 1px solid var(--border, #d0d7de);
  }
  .recent li:last-child { border-bottom: none; }
  .recent li:hover { background: rgba(127, 127, 127, 0.08); }
  .name { font-size: 13px; }
  .path { font-size: 11px; color: var(--muted, #656d76); overflow: hidden; text-overflow: ellipsis; }
  :global(html[data-theme='dark']) .recent li:hover { background: rgba(139, 148, 158, 0.1); }
</style>
