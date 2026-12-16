<script lang="ts">
  export let line: number;
  export let col: number;
  export let words: number;
  export let time: string;
  export let bytes: number;
  export let dirty: boolean;

  function fmtBytes(b: number): string {
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / 1024 / 1024).toFixed(1)} MB`;
  }
</script>

<div class="status">
  <span class="spacer"></span>
  <span class="item">Ln {line}, Col {col}</span>
  <span class="item">{words} words</span>
  <span class="item">{time} read</span>
  <span class="item">{fmtBytes(bytes)}</span>
  <span class="item" class:dirty={dirty}>{dirty ? 'unsaved' : 'saved'}</span>
</div>

<style>
  .status {
    display: flex; align-items: center; gap: 16px;
    flex: 0 0 auto;                /* fixed natural height; content pane above absorbs spare height */
    flex-wrap: nowrap;
    min-width: 0;
    min-height: 22px; padding: 0 12px; border-top: 1px solid var(--border, #d0d7de);
    background: var(--status-bg, #FDFDFD); font-size: 12px; color: var(--muted, #656d76);
  }
  :global(html[data-theme='dark']) .status { background: #181818; color: #8b949e; }
  .spacer { flex: 1; }
  .item { white-space: nowrap; }
  .dirty { color: #d29922; }
</style>
