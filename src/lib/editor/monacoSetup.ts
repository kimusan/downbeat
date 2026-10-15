import * as monaco from 'monaco-editor';
import { language as baseMarkdown } from 'monaco-editor/languages/definitions/markdown/markdown';
import { initVimMode, type VimAdapterInstance } from 'monaco-vim';
import { EditorWorker } from '../../workers/monaco';

export type EditorTheme = 'light' | 'dark' | string;

let configured = false;

export function setupMonaco(): void {
  if (configured) return;
  configured = true;
  self.MonacoEnvironment = {
    getWorker(_workerId: string, _label: string) {
      return new Worker(EditorWorker, { type: 'module' });
    },
  };
  // Monaco 0.57 has no merge API: setMonarchTokensProvider replaces the
  // tokenizer, so the full base grammar is re-provided via spread. The new
  // rules precede the base linecontent rules so they win over its link
  // patterns for ![[...]] and [[...]].
  const md = baseMarkdown as monaco.languages.IMonarchLanguage;
  monaco.languages.setMonarchTokensProvider('markdown', {
    ...md,
    tokenizer: {
      ...md.tokenizer,
      linecontent: [
        // Phase 3 constructs, placed before the base link rules so they win.
        [/!\[\[[^\[\]]+?\]\]/, 'constant'],   // ![[embed]]
        [/\[\[[^\[\]]+?\]\]/, 'type'],          // [[wikilink]] / [[wikilink|alias]]
        [/\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/i, 'metatag'], // [!TYPE] callout marker
        ...md.tokenizer.linecontent,
      ],
    },
  });
}

const EDITOR_OPTIONS: monaco.editor.IStandaloneEditorConstructionOptions = {
  fontFamily: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
  fontSize: 14,
  lineHeight: 22,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  smoothScrolling: true,
  cursorSmoothCaretAnimation: 'on',
  renderLineHighlight: 'line',
  padding: { top: 16, bottom: 16 },
  automaticLayout: true,
  wordWrap: 'on',
  tabSize: 2,
  fixedOverflowWidgets: true,
};

function monacoTheme(theme: EditorTheme): string {
  // Builtins map to their Monaco themes; any other (custom) id falls back to
  // the closest builtin. A custom theme's own token theme is a later concern.
  return theme === 'light' ? 'vs' : 'vs-dark';
}

export function setEditorTheme(theme: EditorTheme): void {
  monaco.editor.setTheme(monacoTheme(theme));
}

const vimBindings = new WeakMap<
  monaco.editor.IStandaloneCodeEditor,
  VimAdapterInstance
>();

// Idempotent: create the binding once when enabled, dispose it when disabled.
// A disposed editor falls out of the WeakMap on its own.
export function setVimEnabled(
  editor: monaco.editor.IStandaloneCodeEditor,
  enabled: boolean,
): void {
  const binding = vimBindings.get(editor);
  if (enabled) {
    if (!binding) vimBindings.set(editor, initVimMode(editor));
  } else if (binding) {
    binding.dispose();
    vimBindings.delete(editor);
  }
}

export function createEditor(
  container: HTMLElement,
  theme: EditorTheme,
): monaco.editor.IStandaloneCodeEditor {
  setupMonaco();
  return monaco.editor.create(container, {
    value: '',
    language: 'markdown',
    theme: monacoTheme(theme),
    ...EDITOR_OPTIONS,
  });
}
