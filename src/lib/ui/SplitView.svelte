<script lang="ts">
  import { createEditor, setEditorTheme, type EditorTheme } from '../editor/monacoSetup';
  import { renderMarkdown } from '../preview/pipeline';
  import type { ViewMode } from './types';
  import type * as monaco from 'monaco-editor';
  import './preview-bridge.css';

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
      const html = await renderMarkdown(content, { theme });
      if (seq === renderSeq) previewHtml = html;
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
    return () => {
      contentSub.dispose();
      cursorSub.dispose();
      e.dispose();
      editor = null;
    };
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
  .preview { flex: 1; overflow-y: auto; }
</style>
