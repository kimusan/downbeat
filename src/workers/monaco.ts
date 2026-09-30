// Vite emits this as a standalone worker chunk referenced by URL.
// Monaco expects the worker to be its own bundled script; importing the
// esm editor.worker entry satisfies that contract. The public
// monaco-editor/editor/editor.worker specifier (per monaco's docs) is the
// one that resolves through the package exports map on Vite 8/Rolldown;
// the deeper esm path does not.
import EditorWorker from 'monaco-editor/editor/editor.worker?worker&url';

export { EditorWorker };
