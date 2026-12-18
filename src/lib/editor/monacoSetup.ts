import * as monaco from 'monaco-editor';
import { language as baseMarkdown } from 'monaco-editor/languages/definitions/markdown/markdown';
import { initVimMode, type VimAdapterInstance } from 'monaco-vim';
import { EditorWorker } from '../../workers/monaco';
import { snippetsForPrefix } from './markdownCompletions';
import { markdownFoldRanges } from './markdownFold';
import { parseKeybinding } from './keybinding';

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

  // Folding: heading sections, fenced code blocks, and list sub-items. A
  // registered provider replaces Monaco's fallback indentation folding, so
  // the list ranges are required to keep the chevrons users had before.
  // Internal `kind` is dropped: Monaco's FoldingRange.kind is a different
  // concept (comment/imports/region).
  monaco.languages.registerFoldingRangeProvider('markdown', {
    provideFoldingRanges(model) {
      return markdownFoldRanges(model.getValue()).map((r) => ({ start: r.start, end: r.end }));
    },
  });

  // Snippet autocomplete: typing a prefix like "bold" or "code" pops the
  // matching snippets, and Ctrl+Space with no prefix browses the whole
  // palette. InsertAsSnippet makes Tab walk the ${n:placeholder} blanks.
  monaco.languages.registerCompletionItemProvider('markdown', {
    provideCompletionItems(model, position) {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      const suggestions = snippetsForPrefix(word.word).map((s) => ({
        label: s.label,
        kind: monaco.languages.CompletionItemKind.Snippet,
        detail: s.detail,
        documentation: { value: '```\n' + s.insertText + '\n```' },
        insertText: s.insertText,
        insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
        range,
      }));
      return { suggestions };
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

// --- autocomplete trigger key -------------------------------------------------
// Rebindable because many systems reserve Ctrl+Space (IME switching being the
// classic collision). Global keybinding rules apply to every editor, so this
// survives tab switches; the previous rules are disposed so rebinding is clean.

const DEFAULT_TRIGGER_KEY = 'ctrl+space';

function keyToKeyCode(key: string): number | null {
  if (/^[a-z]$/.test(key)) return monaco.KeyCode.KeyA + (key.charCodeAt(0) - 97);
  if (/^[0-9]$/.test(key)) return monaco.KeyCode.Digit0 + Number(key);
  const names: Record<string, number> = {
    space: monaco.KeyCode.Space,
    tab: monaco.KeyCode.Tab,
    enter: monaco.KeyCode.Enter,
    '/': monaco.KeyCode.Slash,
    '.': monaco.KeyCode.Period,
    ',': monaco.KeyCode.Comma,
    ';': monaco.KeyCode.Semicolon,
    "'": monaco.KeyCode.Quote,
    '-': monaco.KeyCode.Minus,
    '=': monaco.KeyCode.Equal,
    '[': monaco.KeyCode.BracketLeft,
    ']': monaco.KeyCode.BracketRight,
    '\\': monaco.KeyCode.Backslash,
    '`': monaco.KeyCode.Backquote,
  };
  return names[key] ?? null;
}

let autocompleteRules: { dispose(): void } | undefined;

export function setAutocompleteKey(serialized: string): void {
  const parsed = parseKeybinding(serialized);
  const keyCode = parsed ? keyToKeyCode(parsed.key) : null;
  if (!parsed || keyCode === null) return; // invalid key: keep the previous binding

  autocompleteRules?.dispose();
  autocompleteRules = undefined;
  if (serialized === DEFAULT_TRIGGER_KEY) return; // default binding intact again

  const mods =
    (parsed.ctrl ? monaco.KeyMod.CtrlCmd : 0) |
    (parsed.meta ? monaco.KeyMod.WinCtrl : 0) |
    (parsed.alt ? monaco.KeyMod.Alt : 0) |
    (parsed.shift ? monaco.KeyMod.Shift : 0);

  autocompleteRules = monaco.editor.addKeybindingRules([
    { keybinding: mods | keyCode, command: 'editor.action.triggerSuggest' },
    // Free the default trigger so it can go back to the OS (IME etc.).
    { keybinding: monaco.KeyMod.CtrlCmd | monaco.KeyCode.Space, command: null },
  ]);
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
): monaco.editor.IStandaloneCodeEditor {
  setupMonaco();
  // No `theme` in the options: Monaco applies that option to the GLOBAL
  // standalone theme service, so passing one here would flip every open
  // editor whenever a new tab's editor is created. The global theme is
  // owned by setEditorTheme(); a new editor simply inherits it.
  return monaco.editor.create(container, {
    value: '',
    language: 'markdown',
    ...EDITOR_OPTIONS,
  });
}
