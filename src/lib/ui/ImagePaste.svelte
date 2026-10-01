<script lang="ts">
  import { Range } from 'monaco-editor';
  import type { TabModel } from '../tabs/TabModel.svelte';
  import { writeImage } from '../doc';

  let { model } = $props<{ model: TabModel | null }>();

  function handlePaste(e: ClipboardEvent) {
    const m = model;
    if (!m || !m.path || !m.editor) return;
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const file = item.getAsFile();
        if (!file) return;
        void (async () => {
          const bytes = new Uint8Array(await file.arrayBuffer());
          const base = m.path!.replace(/\.[^.]+$/, '');
          const ext = file.type.split('/')[1] ?? 'png';
          const fileName = `${base}-img-${Date.now().toString(36)}.${ext}`;
          await writeImage(fileName, bytes);
          if (!m.editor) return; // tab may have switched (and been detached) during the write
          const rel = `./${fileName.split(/[\\/]/).pop()}`;
          const pos = m.editor.getPosition();
          if (!pos) return;
          const md = `\n![image](${rel})\n`;
          m.editor!.executeEdits('paste-image', [
            { range: new Range(pos.lineNumber, 1, pos.lineNumber, 1), text: md },
          ]);
        })();
        return;
      }
    }
  }

  $effect(() => {
    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  });
</script>

<!-- no DOM output -->
