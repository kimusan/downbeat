<script lang="ts">
  import { readFile, writeFile, pickFileToOpen, pickSavePath } from './lib/doc';
  import { type EditorTheme } from './lib/editor/monacoSetup';
  import SplitView from './lib/ui/SplitView.svelte';
  import StatusBar from './lib/ui/StatusBar.svelte';
  import Toolbar from './lib/ui/Toolbar.svelte';
  import { countWords, readingTime } from './lib/ui/stats';
  import type { ViewMode } from './lib/ui/types';
  import { loadTheme, saveTheme } from './lib/theme/store';

  let path = $state<string | null>(null);
  let content = $state('');
  let savedContent = $state('');
  let error = $state('');
  let theme = $state<EditorTheme>('light');
  let view = $state<ViewMode>('split');
  let cursor = $state({ line: 1, col: 1 });

  // Default to the OS color scheme; Task 7 overrides this with the saved preference.
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    theme = 'dark';
  }

  const dirty = $derived(content !== savedContent);
  const words = $derived(countWords(content));
  const time = $derived(readingTime(content));
  const bytes = $derived(new TextEncoder().encode(content).length);

  // Keep the document root in sync so global css vars and preview styles flip.
  $effect(() => {
    void theme;
    document.documentElement.dataset.theme = theme;
  });

  // One-time load: if the user previously chose a theme, it wins over the OS default.
  $effect(() => {
    let active = true;
    void loadTheme().then((saved) => {
      if (active && saved) theme = saved;
    });
    return () => { active = false; };
  });

  async function doOpen() {
    const picked = await pickFileToOpen();
    if (!picked) return;
    error = '';
    try {
      content = await readFile(picked);
      savedContent = content;
      path = picked;
    } catch (e) { error = String(e); }
  }
  async function doSave() {
    if (!path) return;
    error = '';
    try { await writeFile(path, content); savedContent = content; }
    catch (e) { error = String(e); }
  }
  async function doSaveAs() {
    const picked = await pickSavePath(path ? path.split(/[\\/]/).pop() : 'untitled.md');
    if (!picked) return;
    error = '';
    try { await writeFile(picked, content); savedContent = content; path = picked; }
    catch (e) { error = String(e); }
  }

  function onKeyDown(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      if (dirty) (path ? doSave() : doSaveAs());
    }
  }
  window.addEventListener('keydown', onKeyDown);

  function setContent(v: string) { content = v; }
  function setCursor(line: number, col: number) { cursor = { line, col }; }
</script>

{#if error}<div class="error-bar">{error}</div>{/if}
<Toolbar
  {path}
  {dirty}
  {theme}
  {view}
  onOpen={doOpen}
  onSave={doSave}
  onSaveAs={doSaveAs}
  onTheme={(t) => { theme = t; void saveTheme(t); }}
  onView={(v) => (view = v)}
/>
{#if content || path}
  <SplitView
    {content}
    {theme}
    {view}
    onContentChange={setContent}
    onCursorChange={setCursor}
  />
{/if}
<StatusBar
  line={cursor.line}
  col={cursor.col}
  {words}
  time={time}
  bytes={bytes}
  {dirty}
/>

<style>
  /* overflow: hidden keeps the window from page-scrolling; the panes scroll.
     #app is now the flex column (see app.css), so no flex is needed on body. */
  :global(body) { overflow: hidden; }
  .error-bar { background: #f8514933; color: #da3633; padding: 6px 12px; font-size: 13px; }
</style>
