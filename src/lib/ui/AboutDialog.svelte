<script lang="ts">
  import { openUrl } from '@tauri-apps/plugin-opener';

  let { open, version, onClose } = $props<{
    open: boolean;
    version: string;
    onClose: () => void;
  }>();

  // Escape closes the dialog, but only while it is open.
  $effect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation(); // don't also trigger window-level Escape (zen exit)
        onClose();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  function openLink(url: string) {
    void openUrl(url).catch(() => {});
  }
</script>

{#if open}
  <div class="overlay">
    <button type="button" class="backdrop" onclick={onClose} aria-label="Close about dialog"></button>
    <div class="card" role="dialog" aria-modal="true" aria-label="About Downbeat">
      <button type="button" class="close" onclick={onClose} aria-label="Close about dialog">×</button>

      <img class="app-icon" src="/icon.png" alt="" width="72" height="72" />
      <h2>Downbeat <span class="ver">v{version}</span></h2>
      <p class="tagline">A local-first markdown editor.</p>
      <p class="desc">
        Downbeat keeps your notes where they belong: on your machine. It renders
        markdown live with code highlighting, math, and diagrams, and it never
        phones home — no cloud, no accounts, no telemetry. Built with Tauri,
        Svelte, and Monaco.
      </p>

      <div class="meta">
        <dl>
          <dt>Author</dt>
          <dd>Kim Schulz &lt;kim@schulz.dk&gt;</dd>
          <dt>Homepage</dt>
          <dd><button class="link" onclick={() => openLink('https://schulz.dk')}>schulz.dk</button></dd>
          <dt>Source</dt>
          <dd><button class="link" onclick={() => openLink('https://github.com/kimusan/downbeat')}>github.com/kimusan/downbeat</button></dd>
          <dt>License</dt>
          <dd>Open source — see the repository.</dd>
        </dl>
      </div>
    </div>
  </div>
{/if}

<style>
  .overlay {
    position: fixed;
    inset: 0;
    z-index: 100;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
  }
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
    width: min(420px, 100%);
    background: var(--toolbar-bg, #FDFDFD);
    color: inherit;
    border: 1px solid var(--border, #d0d7de);
    border-radius: 8px;
    box-shadow: 0 12px 32px rgb(0 0 0 / 0.25);
    padding: 24px 28px 28px;
    text-align: center;
  }
  .close {
    position: absolute;
    top: 8px;
    right: 8px;
    border: none;
    background: transparent;
    font-size: 18px;
    line-height: 1;
    padding: 4px 8px;
    border-radius: 6px;
    cursor: pointer;
    color: inherit;
  }
  .close:hover { background: var(--border, #d0d7de); }
  .app-icon {
    display: block;
    margin: 0 auto 12px;
    width: 72px;
    height: 72px;
    border-radius: 16px;
    /* tint the icon toward the accent when the browser cannot load it */
    background: var(--accent, #0969da);
  }
  h2 { margin: 0; font-size: 20px; }
  .ver { font-size: 13px; font-weight: 400; color: var(--muted, #656d76); }
  .tagline { margin: 4px 0 0; font-size: 14px; color: var(--muted, #656d76); }
  .desc {
    margin: 16px 0 0;
    font-size: 13px;
    line-height: 1.6;
    text-align: left;
    color: inherit;
  }
  .meta {
    margin-top: 18px;
    padding-top: 14px;
    border-top: 1px solid var(--border, #d0d7de);
  }
  dl {
    margin: 0;
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 6px 16px;
    text-align: left;
    font-size: 13px;
  }
  dt { color: var(--muted, #656d76); }
  dd { margin: 0; }
  .link {
    border: none;
    padding: 0;
    background: transparent;
    color: var(--accent, #0969da);
    cursor: pointer;
    font: inherit;
    text-decoration: underline;
  }
  .link:hover { opacity: 0.8; }
</style>
