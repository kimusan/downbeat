<script lang="ts">
  import { createEditor, setEditorTheme, type EditorTheme } from '../editor/monacoSetup';
  import { renderMarkdown } from '../preview/pipeline';
  import type { ViewMode } from './types';
  import type * as monaco from 'monaco-editor';
  import './preview-bridge.css';
  import { lineAtOffset, topForLine, prepareStamps, type LineStamp } from '../sync/sync';
  import { Range } from 'monaco-editor';

  let {
    content,
    theme,
    view = 'split',
    onContentChange = () => {},
    onCursorChange = () => {},
  } = $props<{
    content: string;
    theme: EditorTheme;
    view?: ViewMode;
    onContentChange?: (value: string) => void;
    onCursorChange?: (line: number, col: number) => void;
  }>();

  let editorEl = $state<HTMLDivElement | null>(null);
  let previewEl = $state<HTMLElement | null>(null);
  // $state (not a plain let): the content/layout effects depend on `editor`
  // being assigned. Svelte 5 does not deep-proxy a Monaco instance (its
  // prototype is not Object.prototype), so this is for effect dependency only.
  let editor = $state<monaco.editor.IStandaloneCodeEditor | null>(null);
  let previewHtml = $state('');

  const previewVisible = $derived(view === 'split' || view === 'preview');
  const editorVisible = $derived(view === 'split' || view === 'editor');

  // Preview render: bump a sequence, debounce, paint only the newest result.
  // The sequence check replaces an in-flight guard, which would drop a render
  // and leave stale HTML on screen after fast typing. previewVisible is a
  // dep (not just a runtime check) so the preview refreshes when it is shown
  // again after being hidden in editor-only mode.
  let renderSeq = 0;
  let renderTimer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => {
    void content;
    void theme;
    void previewVisible;
    clearTimeout(renderTimer);
    const seq = ++renderSeq;
    renderTimer = setTimeout(async () => {
      if (!previewVisible) return;
      try {
        const html = await renderMarkdown(content, { theme });
        if (seq === renderSeq) previewHtml = html;
      } catch {
        // Leave the last successful render in place; the pipeline does not
        // throw today, this just avoids an unhandled rejection.
      }
    }, 100);
    return () => clearTimeout(renderTimer);
  });

  $effect(() => { void view; if (editor) editor.layout(); });

  // Create the editor once per editor element. Nothing below reads content or
  // theme, so typing and theme switches do not tear down and rebuild Monaco;
  // content and theme are applied by their own effects further down.
  $effect(() => {
    if (!editorEl) return;
    const e = createEditor(editorEl, 'light');
    editor = e;
    const contentSub = e.onDidChangeModelContent(() => {
      onContentChange(e.getValue());
    });
    const cursorSub = e.onDidChangeCursorPosition((ev) => {
      onCursorChange(ev.position.lineNumber, ev.position.column);
    });
    e.focus();
    const scrollSub = e.onDidScrollChange(onEditorScroll);
    return () => {
      contentSub.dispose();
      cursorSub.dispose();
      scrollSub.dispose();
      e.dispose();
      editor = null;
    };
  });

  $effect(() => {
    void previewEl;
    if (previewEl) previewEl.addEventListener('scroll', onPreviewScroll, { passive: true });
    return () => { previewEl?.removeEventListener('scroll', onPreviewScroll); };
  });

  // Re-read stamps whenever the preview HTML changes (content edits, open, theme).
  $effect(() => {
    void previewHtml;
    refreshStamps();
  });

  // Keep the monaco model in sync when content changes from outside the editor.
  // Also sets the initial value on mount (runs after the create effect above).
  $effect(() => {
    void content;
    if (editor) {
      const model = editor.getModel();
      if (model && model.getValue() !== content) {
        editor.setValue(content);
      }
    }
  });

  // Apply the monaco theme on mount and on every app theme change.
  // setEditorTheme is global, so one call covers the current editor.
  $effect(() => {
    void theme;
    setEditorTheme(theme);
  });

  // --- scroll sync ---
  // A transient guard suppresses the scroll event our own programmatic scroll
  // produces on the other pane, so the panes do not chase each other. It is
  // deliberately NOT a sticky "last driver" latch: with a latch, the first
  // editor scroll would set driver='editor' and onPreviewScroll would early-
  // return forever, permanently disabling preview->editor sync. Clearing the
  // guard after a short window restores whichever pane the user scrolls next.
  let editorProgrammatic = false;
  let previewProgrammatic = false;
  let syncTimer: ReturnType<typeof setTimeout> | undefined;
  const SYNC_DEBOUNCE = 60;
  const GUARD_MS = 80;

  // Preview block stamps, kept in sync whenever the preview re-renders or the
  // document loads. Recomputed here (not cached across renders) because block
  // offsetTops change when content changes.
  let byTop: LineStamp[] = [];
  let byLine: LineStamp[] = [];

  function refreshStamps() {
    if (!previewEl) { byTop = []; byLine = []; return; }
    const raw: LineStamp[] = [];
    previewEl.querySelectorAll<HTMLElement>('[data-line]').forEach((el) => {
      const line = Number(el.dataset.line);
      if (Number.isFinite(line)) raw.push({ line, top: el.offsetTop });
    });
    const { byTop: t, byLine: l } = prepareStamps(raw);
    byTop = t;
    byLine = l;
  }

  function editorLineAtTop(): number {
    if (!editor) return 1;
    const ranges = editor.getVisibleRanges();
    return ranges.length > 0 ? ranges[0].startLineNumber : 1;
  }

  function clampScrollTop(el: HTMLElement, top: number): number {
    const max = Math.max(0, el.scrollHeight - el.clientHeight);
    return Math.min(Math.max(0, top), max);
  }

  function syncEditorToPreview() {
    if (!editor || !previewEl) return;
    refreshStamps();
    const line = editorLineAtTop();
    previewProgrammatic = true;
    previewEl.scrollTop = clampScrollTop(previewEl, topForLine(byLine, line));
    setTimeout(() => { previewProgrammatic = false; }, GUARD_MS);
  }

  function syncPreviewToEditor() {
    if (!editor || !previewEl) return;
    refreshStamps();
    const line = lineAtOffset(byTop, previewEl.scrollTop);
    editorProgrammatic = true;
    // Reveal near the top only if the line is not already visible.
    editor.revealRangeNearTopIfOutsideViewport(new Range(line, 1, line, 1));
    setTimeout(() => { editorProgrammatic = false; }, GUARD_MS);
  }

  function onEditorScroll() {
    if (editorProgrammatic) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncEditorToPreview, SYNC_DEBOUNCE);
  }

  function onPreviewScroll() {
    if (previewProgrammatic) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncPreviewToEditor, SYNC_DEBOUNCE);
  }
</script>

<!-- Both panes stay mounted; view mode toggles visibility with CSS so the
     editor keeps its model, cursor, and scroll position across mode
     switches. Unmounting the editor pane would dispose Monaco and lose
     all of that state. -->
<div class="container">
  <div
    bind:this={editorEl}
    class="pane editor-pane"
    class:hidden={!editorVisible}
    class:split-edge={editorVisible && previewVisible}
  ></div>
  <div
    bind:this={previewEl}
    class="pane preview"
    class:hidden={!previewVisible}
    role="document"
  >{@html previewHtml}</div>
</div>

<style>
  .container {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .pane { min-width: 0; min-height: 0; }
  .hidden { display: none; }
  .editor-pane { flex: 1; }
  .editor-pane.split-edge { border-right: 1px solid var(--border, #d0d7de); }
  /* position: relative makes this pane the offsetParent of the stamped
     blocks, so their offsetTop is measured against the scroll pane and lines
     up with previewEl.scrollTop (required by the scroll sync). */
  .preview { flex: 1; overflow-y: auto; position: relative; }
</style>
