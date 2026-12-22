import { createEditor } from '../editor/monacoSetup';
import type * as monaco from 'monaco-editor';
import type { ViewMode } from '../ui/types';

export class TabModel {
  // Stable identity for DOM lookups (tab strip scroll-into-view).
  private static nextId = 0;
  readonly id = String(++TabModel.nextId);
  path = $state<string | null>(null);
  content = $state('');
  savedContent = $state('');
  // Diff baseline for gutter change markers: swapped on loads, reloads, and
  // explicit saves (checkpoint), never by typing or autosave, so markers read
  // as "changed since my last save". Distinct from savedContent, which the
  // dirty flag derives from and which autosave also swaps.
  markerBaseline = $state('');
  view = $state<ViewMode>('split');
  ratio = $state(0.5);
  cursor = $state({ line: 1, col: 1 });
  isExternal = $state(false);
  dirty = $derived(this.content !== this.savedContent);

  editor = $state<monaco.editor.IStandaloneCodeEditor | null>(null);
  editorEl = $state<HTMLDivElement | null>(null);
  // Saved on detach so a re-adopted tab restores its scroll and selection.
  viewState: monaco.editor.ICodeEditorViewState | null = null;

  constructor(opts: { path?: string; content?: string }) {
    if (opts.path !== undefined) this.path = opts.path;
    const c = opts.content ?? '';
    this.content = c;
    this.savedContent = c;
    this.markerBaseline = c;
  }

  // An explicit save: the change-marker baseline catches up to what is now
  // on disk, clearing the gutter markers.
  checkpoint(): void {
    this.markerBaseline = this.content;
  }

  ensureEditor(): void {
    if (this.editor || !this.editorEl) return;
    const e = createEditor(this.editorEl);
    e.setValue(this.content);
    e.onDidChangeModelContent(() => {
      this.content = e.getValue();
    });
    e.onDidChangeCursorPosition((ev) => {
      this.cursor = { line: ev.position.lineNumber, col: ev.position.column };
    });
    this.editor = e;
    if (this.viewState) e.restoreViewState(this.viewState);
    e.focus();
  }

  setContent(v: string): void {
    if (v === this.content) return;
    // Never clobber unsaved edits from an external set.
    if (this.dirty) { this.isExternal = true; return; }
    if (this.editor && this.editor.getValue() !== v) this.editor.setValue(v);
    this.content = v;
    this.savedContent = v;
    this.markerBaseline = v;
  }

  // Apply a value the user has accepted from disk: clears the dirty state
  // and the external flag so a later save does not fight the reload.
  reload(v: string): void {
    if (this.editor && this.editor.getValue() !== v) this.editor.setValue(v);
    this.content = v;
    this.savedContent = v;
    this.markerBaseline = v;
    this.isExternal = false;
  }

  getCursor() {
    return this.cursor;
  }

  detach(): void {
    if (this.editor) {
      this.viewState = this.editor.saveViewState();
      this.editor.dispose();
      this.editor = null;
    }
  }

  dispose(): void {
    this.detach();
  }
}
