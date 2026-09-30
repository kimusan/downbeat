import * as monaco from 'monaco-editor';
import { EditorWorker } from '../../workers/monaco';

export type EditorTheme = 'light' | 'dark';

let configured = false;

export function setupMonaco(): void {
  if (configured) return;
  configured = true;
  self.MonacoEnvironment = {
    getWorker(_workerId: string, _label: string) {
      return new Worker(EditorWorker, { type: 'module' });
    },
  };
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

export function setEditorTheme(theme: EditorTheme): void {
  monaco.editor.setTheme(theme === 'dark' ? 'vs-dark' : 'vs');
}

export function createEditor(
  container: HTMLElement,
  theme: EditorTheme,
): monaco.editor.IStandaloneCodeEditor {
  setupMonaco();
  return monaco.editor.create(container, {
    value: '',
    language: 'markdown',
    theme: theme === 'dark' ? 'vs-dark' : 'vs',
    ...EDITOR_OPTIONS,
  });
}
