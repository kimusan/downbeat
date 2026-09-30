<script lang="ts">
  import { readFile, writeFile, pickFileToOpen, pickSavePath } from './lib/doc';

  let path = $state<string | null>(null);
  let content = $state('');
  let savedContent = $state('');
  let error = $state('');

  const dirty = $derived(content !== savedContent);

  async function doOpen() {
    const picked = await pickFileToOpen();
    if (!picked) return;
    try {
      content = await readFile(picked);
      savedContent = content;
      path = picked;
    } catch (e) {
      error = String(e);
    }
  }

  async function doSave() {
    if (!path) return;
    try {
      await writeFile(path, content);
      savedContent = content;
    } catch (e) {
      error = String(e);
    }
  }

  async function doSaveAs() {
    const picked = await pickSavePath(path ? path.split(/[\\/]/).pop() : 'untitled.md');
    if (!picked) return;
    try {
      await writeFile(picked, content);
      savedContent = content;
      path = picked;
    } catch (e) {
      error = String(e);
    }
  }

  function onKeyDown(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      if (dirty) (path ? doSave() : doSaveAs());
    }
  }

  window.addEventListener('keydown', onKeyDown);
</script>

<main style="display:flex; flex-direction:column; height:100vh; font-family:sans-serif;">
  <div style="display:flex; gap:8px; padding:8px; align-items:center;">
    <button on:click={doOpen}>Open</button>
    <button on:click={doSave} disabled={!dirty && !!path}>Save</button>
    <button on:click={doSaveAs}>Save As</button>
    {#if path}<span>{dirty ? '• ' : ''}{path}</span>{/if}
  </div>
  {#if error}<div style="color:red; padding:8px;">{error}</div>{/if}
  <div style="padding:8px;">{content}</div>
</main>
