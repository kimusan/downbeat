<script lang="ts">
  import { openUrl } from '@tauri-apps/plugin-opener';
  import { icon } from './icons';

  let {
    version,
    current,
    url,
    onDismiss,
  } = $props<{
    version: string;
    current: string;
    url: string;
    onDismiss: () => void;
  }>();
</script>

<div class="update-toast" role="status" aria-live="polite">
  <span class="glyph">{@html icon('info')}</span>
  <div class="body">
    <strong>Downbeat {version} is available</strong>
    <span class="muted">You are running {current}</span>
  </div>
  <button
    class="download"
    onclick={() => void openUrl(url).catch(() => {})}
  >Download</button>
  <button class="dismiss" onclick={onDismiss} aria-label="Dismiss update notice">
    {@html icon('close')}
  </button>
</div>

<style>
  .update-toast {
    position: fixed;
    right: 12px;
    bottom: 34px; /* above the 22px status bar */
    z-index: 90;  /* below dialogs (100), above everything else */
    display: flex;
    align-items: center;
    gap: 10px;
    max-width: 380px;
    padding: 10px 12px;
    background: var(--toolbar-bg, #FDFDFD);
    color: inherit;
    border: 1px solid var(--border, #d0d7de);
    border-radius: 8px;
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.2);
    font-size: 13px;
    animation: slide-in 200ms ease-out;
  }
  @keyframes slide-in {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .glyph {
    display: flex;
    flex-shrink: 0;
    color: var(--accent, #0969da);
  }
  .glyph :global(svg) { width: 18px; height: 18px; }
  .body { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .muted { color: var(--muted, #656d76); font-size: 12px; }
  .download {
    flex-shrink: 0;
    border: none;
    border-radius: 6px;
    padding: 5px 12px;
    background: var(--accent, #0969da);
    color: #ffffff;
    font: inherit;
    font-size: 12px;
    cursor: pointer;
  }
  .download:hover { opacity: 0.9; }
  .dismiss {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 22px;
    height: 22px;
    padding: 0;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: var(--muted, #656d76);
    cursor: pointer;
  }
  .dismiss :global(svg) { width: 10px; height: 10px; }
  .dismiss:hover { background: var(--hover-wash, rgba(51, 54, 56, 0.05)); color: inherit; }
</style>
