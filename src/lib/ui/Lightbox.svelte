<script lang="ts">
  import { onMount } from 'svelte';
  let { src, onClose } = $props<{ src: string; onClose: () => void }>();

  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') onClose();
  }
  onMount(() => {
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });
</script>

<div class="overlay" onclick={onClose} role="dialog" aria-modal="true">
  <img class="img" src={src} alt="enlarged" />
</div>

<style>
  .overlay {
    position: fixed; inset: 0; z-index: 100;
    background: rgba(0, 0, 0, 0.85);
    display: flex; align-items: center; justify-content: center;
    cursor: zoom-out; padding: 24px;
  }
  .img { max-width: 100%; max-height: 100%; object-fit: contain; }
</style>
