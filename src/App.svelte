<script lang="ts">
  import { readFile, writeFile, pickFileToOpen, pickSavePath } from './lib/doc';
  import { TabsStore } from './lib/tabs/TabsStore.svelte';
  import type { TabModel } from './lib/tabs/TabModel.svelte';
  import { loadSession, addRecent, removeRecent, mutateSession, type Session } from './lib/tabs/session';
  import SplitView from './lib/ui/SplitView.svelte';
  import HomeView from './lib/ui/HomeView.svelte';
  import StatusBar from './lib/ui/StatusBar.svelte';
  import TitleBar from './lib/ui/TitleBar.svelte';
  import AboutDialog from './lib/ui/AboutDialog.svelte';
  import UpdateToast from './lib/ui/UpdateToast.svelte';
  import { checkForUpdate, type UpdateInfo } from './lib/update/check';
  import { relaunch } from '@tauri-apps/plugin-process';
  import ImagePaste from './lib/ui/ImagePaste.svelte';
  import { ask } from '@tauri-apps/plugin-dialog';
  import { getCurrentWindow } from '@tauri-apps/api/window';
  import { invoke } from '@tauri-apps/api/core';
  import { openWindowWithFiles } from './lib/tabs/windows';
  import { applyTitleBarMode, broadcastTitleBarMode, onTitleBarModeChange } from './lib/window/mode';
  import { countWords, readingTime } from './lib/ui/stats';
  import {
    DEFAULT_SETTINGS,
    loadSettings,
    saveSettings,
    type AppSettings,
  } from './lib/theme/settings';
  import { resolveTheme, systemTheme, type ThemeId } from './lib/theme/themes';
  import Settings from './lib/ui/Settings.svelte';
  import QuickOpen from './lib/ui/QuickOpen.svelte';
  import CommandPalette from './lib/ui/CommandPalette.svelte';
  import { resolveTargetPath } from './lib/preview/paths';
  import { setVimEnabled, setAutocompleteKey } from './lib/editor/monacoSetup';
  import { surroundSelection, toggleLinePrefix, insertTable } from './lib/editor/actions';
  import { renderMarkdown } from './lib/preview/pipeline';
  import { toStandaloneHtml } from './lib/export/exportHtml';
  import { printToPdf } from './lib/export/print';

  const params = new URLSearchParams(location.search);
  const myLabel = params.get('win') ?? 'main';
  // Secondary windows receive their files via the ?files= query (windows.ts).
  // The main window instead asks the backend for command-line arguments
  // (files opened via "Open with Downbeat"); argvChecked flips once that
  // answer (or its failure) has arrived, so session restore never races it.
  let startupFiles = $state<string[]>((params.get('files') ?? '').split(',').filter(Boolean));
  let argvChecked = $state((params.get('files') ?? '').length > 0 || myLabel !== 'main');
  const isCoordinator = myLabel === 'main';

  const store = new TabsStore({ readFile });

  let error = $state('');
  let theme = $state<'light' | 'dark' | 'system'>('system');
  let systemBase = $state<'light' | 'dark'>(systemTheme());
  let session = $state<Session | null>(null);
  let zen = $state(false);
  let contentZoom = $state(1);
  let showToc = $state(false);
  let settings = $state<AppSettings>(DEFAULT_SETTINGS);
  let showSettings = $state(false);
  let showAbout = $state(false);
  let update = $state<UpdateInfo | null>(null);
  let showQuickOpen = $state(false);
  let showPalette = $state(false);
  function toggleZen() { zen = !zen; }

  const active = $derived(store.active);
  const dirty = $derived(!!active?.dirty);
  const words = $derived(active ? countWords(active.content) : 0);
  const time = $derived(active ? readingTime(active.content) : '0 min');
  const bytes = $derived(active ? new TextEncoder().encode(active.content).length : 0);
  const path = $derived(active?.path ?? null);
  const activeView = $derived(active?.view ?? null);
  const cursor = $derived(active?.cursor ?? { line: 1, col: 1 });

  // The resolved base: an explicit preference wins; otherwise follow the OS.
  const resolvedBase = $derived(theme === 'system' ? systemBase : theme);

  // Quick open: the session's recent files as picker items (id=path,
  // label=filename, hint=full path). Empty until the session has loaded.
  const quickOpenItems = $derived(
    (session?.recent ?? []).map((r) => ({
      id: r.path,
      label: r.path.split(/[\\/]/).pop() ?? r.path,
      hint: r.path,
    })),
  );

  // Palette: a flat list of app commands. Save/Save As and the view switches
  // are only meaningful with an open tab, so guard on store.active; the
  // handlers no-op when there is nothing to act on anyway.
  const paletteCommands = $derived(
    (() => {
      const cmds: { id: string; label: string; run: () => void }[] = [
        { id: 'new', label: 'New file', run: () => store.newUntitled() },
        { id: 'open', label: 'Open file…', run: () => void doOpen() },
      ];
      if (store.active) {
        cmds.push(
          { id: 'save', label: 'Save', run: () => void doSave() },
          { id: 'save-as', label: 'Save as…', run: () => void doSaveAs() },
          { id: 'view-split', label: 'View: Split', run: () => setView('split') },
          { id: 'view-editor', label: 'View: Editor', run: () => setView('editor') },
          { id: 'view-preview', label: 'View: Preview', run: () => setView('preview') },
          { id: 'export-html', label: 'Export as HTML…', run: () => void exportHtml() },
          { id: 'export-pdf', label: 'Print / Save as PDF…', run: exportPdf },
        );
      }
      cmds.push(
        { id: 'theme', label: 'Toggle theme', run: () => setThemePref(resolvedBase === 'light' ? 'dark' : 'light') },
        { id: 'toc', label: 'Toggle table of contents', run: () => (showToc = !showToc) },
        { id: 'zen', label: 'Toggle zen mode', run: toggleZen },
        { id: 'settings', label: 'Settings', run: () => (showSettings = true) },
      );
      return cmds;
    })(),
  );

  function setView(v: 'split' | 'editor' | 'preview') {
    if (store.active) { store.active.view = v; scheduleSessionSave(); }
  }

  // Apply the active preset's CSS vars to the document root (overriding the
  // static :root/[data-theme] rules) and keep dataset.theme in sync so the
  // existing global CSS overrides keep working.
  $effect(() => {
    void theme;
    void systemBase;
    const root = document.documentElement;
    for (const [k, v] of Object.entries(resolveTheme(resolvedBase).vars)) {
      root.style.setProperty(k, v);
    }
    root.dataset.theme = resolvedBase;
  });

  // Follow-system: track OS color scheme changes live.
  $effect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => { systemBase = e.matches ? 'dark' : 'light'; };
    mq.addEventListener('change', onChange);
    return () => { mq.removeEventListener('change', onChange); };
  });

  $effect(() => {
    void zen;
    document.documentElement.dataset.zen = zen ? 'true' : 'false';
  });

  // One-time load: the persisted settings object is the source of truth; seed
  // the live theme/zoom state from it so there is a single place to edit them.
  // The window is created hidden (tauri.conf.json visible:false) so the
  // decoration mode can be resolved before anything is painted — no frameless
  // flash for systemTitleBar users.
  let settingsReady = $state(false);
  $effect(() => {
    let active = true;
    void loadSettings().then(async (s) => {
      if (!active) return;
      settings = s;
      settingsReady = true;
      theme = s.theme as 'light' | 'dark' | 'system';
      contentZoom = s.zoom;
      try {
        await applyTitleBarMode(s.systemTitleBar);
      } finally {
        void getCurrentWindow().show();
      }
    });
    return () => { active = false; };
  });

  // Toggle the escape hatch: persist, apply here, and tell other windows.
  // Broadcast runs regardless of apply outcome so siblings never desync.
  function setSystemTitleBar(v: boolean) {
    updateSettings({ systemTitleBar: v });
    void applyTitleBarMode(v).finally(() => broadcastTitleBarMode(v));
  }

  // Live cross-window sync: apply what another window broadcast, no re-emit.
  $effect(() => {
    const unlisten = onTitleBarModeChange((v) => {
      settings = { ...settings, systemTitleBar: v };
      void applyTitleBarMode(v);
    });
    return () => { void unlisten.then((u) => u()); };
  });

  function onAbout() {
    showAbout = true;
  }

  // Startup update check: ask GitHub for the newest release a couple of
  // seconds in (after the UI settles), show a toast only if it is newer.
  // checkForUpdate swallows every failure, so offline starts stay silent.
  $effect(() => {
    const t = setTimeout(() => {
      void checkForUpdate(__APP_VERSION__).then((u) => (update = u));
    }, 2500);
    return () => clearTimeout(t);
  });

  // Close every tab to reveal the home view. One confirm for the whole batch,
  // so N dirty tabs do not mean N dialogs.
  async function goHome() {
    if (store.tabs.length === 0) return;
    if (store.tabs.some((t) => t.dirty)) {
      const ok = await ask('Close all tabs? Unsaved changes will be lost.', {
        kind: 'warning',
        okLabel: 'Discard',
      });
      if (!ok) return;
    }
    for (const t of [...store.tabs]) {
      if (t.path) void unwatch(t.path);
      await store.close(t);
    }
    scheduleSessionSave();
  }

  // Base editor font size + line height (mirrors EDITOR_OPTIONS in monacoSetup.ts).
  // Monaco 0.57 has no `zoom` option (only a global setZoomLevel with integer
  // steps), so content zoom scales the editor by multiplying its fontSize and
  // lineHeight, which ARE updatable via updateOptions. The reactive effect
  // below applies that scale to the active editor, so a newly adopted editor
  // (tab switch, open) picks up the current zoom instead of staying at 100%.
  const BASE_FONT_SIZE = 14;
  const BASE_LINE_HEIGHT = 22;

  function updateSettings(patch: Partial<AppSettings>) {
    settings = { ...settings, ...patch };
    void saveSettings(settings);
  }

  function setZoom(z: number) {
    contentZoom = Math.min(1.6, Math.max(0.8, Math.round(z * 10) / 10));
    updateSettings({ zoom: contentZoom });
  }

  // Sets the theme PREFERENCE (the menu radios and toolbar toggle both feed it).
  function setThemePref(t: ThemeId | 'system') {
    theme = t as 'light' | 'dark' | 'system';
    updateSettings({ theme: t });
  }

  $effect(() => {
    void contentZoom;
    const ed = store.active?.editor;
    if (!ed) return;
    ed.updateOptions({
      fontSize: Math.round(BASE_FONT_SIZE * contentZoom * 10) / 10,
      lineHeight: Math.round(BASE_LINE_HEIGHT * contentZoom * 10) / 10,
    });
  });

  // Word wrap: same reactive pattern as the zoom effect above, so a newly
  // adopted editor (tab switch, open) picks up the current setting.
  $effect(() => {
    void settings.wordWrap;
    const ed = store.active?.editor;
    if (!ed) return;
    ed.updateOptions({ wordWrap: settings.wordWrap ? 'on' : 'off' });
  });

  // Autocomplete trigger key: global Monaco keybinding rules, re-applied
  // whenever the setting changes (Settings dialog or session load).
  $effect(() => {
    void settings.autocompleteKey;
    setAutocompleteKey(settings.autocompleteKey);
  });

  // Vim mode: same reactive pattern, so a newly adopted editor (tab switch,
  // open) picks up the current setting, and toggling the setting applies or
  // disposes the binding on the active editor.
  $effect(() => {
    void settings.vim;
    const ed = store.active?.editor;
    if (!ed) return;
    setVimEnabled(ed, settings.vim);
  });

  // Autosave: best-effort. While enabled, a dirty active tab with a path is
  // saved every 20s. The interval only restarts when the autosave flag flips
  // (the effect re-runs); the tick reads live tab state.
  $effect(() => {
    void settings.autosave;
    if (!settings.autosave) return;
    const t = setInterval(() => {
      const tab = store.active;
      if (tab?.dirty && tab.path) void doSave({ explicit: false });
    }, 20000);
    return () => clearInterval(t);
  });

  // One-time load: pull recent files from the session store so the home view can list them.
  $effect(() => {
    let active = true;
    void loadSession().then((s) => { if (active) session = s; });
    return () => { active = false; };
  });

  // Main window: ask the backend once for files passed on the command line.
  // Failure (e.g. plain browser dev) just proceeds with session restore.
  $effect(() => {
    if (argvChecked) return;
    void invoke<string[]>('startup_files')
      .then((files) => {
        if (files.length > 0) startupFiles = files;
      })
      .catch(() => {})
      .finally(() => {
        argvChecked = true;
      });
  });

  // Restore on launch: new windows open their startup files; the coordinator
  // reopens its last tabs (or the most recent file) once the session loads.
  // The main window waits for the startup_files answer before restoring, so
  // an "Open with Downbeat" launch opens the file, not the last session —
  // unless restoreLastTabs is on, in which case the last session's tabs come
  // back too and the new file stays the active tab.
  let restored = false;
  $effect(() => {
    void session;
    if (restored || !session || !argvChecked || !settingsReady) return;
    if (startupFiles.length > 0) {
      // New window: open the paths. With restoreLastTabs (main window only),
      // prepend the last session's tabs; store.open dedupes, so a file that
      // is already open just activates.
      restored = true;
      let paths = startupFiles;
      let restoreViews: { path: string; view: 'split' | 'editor' | 'preview'; ratio: number }[] = [];
      if (settings.restoreLastTabs && isCoordinator) {
        const entry = session!.windows[myLabel];
        restoreViews = entry?.tabs ?? [];
        paths = [...restoreViews.map((t) => t.path), ...startupFiles];
      }
      void store.load(paths, { active: startupFiles[0] }).then(() => {
        for (const wt of restoreViews) {
          const tab = store.tabs.find((t) => t.path === wt.path);
          if (tab) { tab.view = wt.view; tab.ratio = wt.ratio; }
        }
        for (const p of startupFiles) void watch(p);
        if (!isCoordinator) {
          void getCurrentWindow().emitTo('main', 'db-windows-ack', {
            label: myLabel,
            tabs: store.tabs
              .filter((t) => t.path)
              .map((t) => ({ path: t.path as string, view: t.view, ratio: t.ratio })),
            active: store.active?.path ?? undefined,
          });
        }
      });
      return;
    }
    if (isCoordinator) {
      restored = true;
      void (async () => {
        const entry = session!.windows[myLabel];
        if (entry?.tabs?.length) {
          for (const wt of entry.tabs) {
            try {
              const tab = await store.open(wt.path);
              tab.view = wt.view;
              tab.ratio = wt.ratio;
              void watch(wt.path);
            } catch { /* skip unreadable files */ }
          }
          if (entry.active) {
            const a = store.tabs.find((t) => t.path === entry.active);
            if (a) store.setActive(a);
          }
        } else if (session!.recent.length > 0) {
          await store.load([session!.recent[0].path]);
          void watch(session!.recent[0].path);
        }
      })();
    } else {
      restored = true;
    }
  });

  if (isCoordinator) {
    void getCurrentWindow().listen<{
      label: string;
      tabs: { path: string; view: 'split' | 'editor' | 'preview'; ratio: number }[];
      active?: string;
    }>('db-windows-ack', async (e) => {
      session = await mutateSession((s) => {
        s.windows[e.payload.label] = { tabs: e.payload.tabs, active: e.payload.active };
      });
    });

    // A second app launch (double-clicked file while Downbeat is running)
    // hands its paths to this instance; open them as tabs.
    void getCurrentWindow().listen<string[]>('db-open-files', (e) => {
      for (const p of e.payload) void openPath(p);
    });
  }

  async function noteRecent(p: string) {
    if (!p) return;
    session = await mutateSession((s) => addRecent(s, p));
  }

  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  function scheduleSessionSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      void mutateSession((s) => {
        s.windows[myLabel] = {
          tabs: store.tabs
            .filter((t) => t.path)
            .map((t) => ({ path: t.path as string, view: t.view, ratio: t.ratio })),
          active: store.active?.path ?? undefined,
        };
      });
    }, 400);
  }

  async function watch(p: string) {
    try { await invoke('watch_file', { path: p }); } catch {}
  }
  async function unwatch(p: string) {
    try { await invoke('unwatch_file', { path: p }); } catch {}
  }

  // One-time: react to on-disk changes of open documents. A clean tab reloads
  // from disk; a dirty tab is flagged so the unsaved-changes guard can prompt.
  $effect(() => {
    let active = true;
    let unlisten: (() => void) | undefined;
    void getCurrentWindow()
      .listen<{ path: string }>('file-changed', (e) => {
        if (!active) return;
        const tab = store.tabs.find((t) => t.path === e.payload.path);
        if (!tab) return;
        if (tab.dirty) {
          void (async () => {
            // Read first: if disk matches our own last write (autosave
            // racing the watcher while the user typed), it is not an
            // external change and the reload prompt must not appear.
            let fresh: string;
            try {
              fresh = await readFile(e.payload.path);
            } catch {
              return;
            }
            if (fresh !== tab.savedContent) {
              const reload = await ask(
                `${tab.path} changed on disk. Reload and discard your edits?`,
                { kind: 'warning', okLabel: 'Reload', cancelLabel: 'Keep edits' },
              );
              if (reload) {
                tab.reload(fresh);
              } else {
                tab.isExternal = true;
              }
            }
          })();
          return;
        }
        void readFile(e.payload.path)
          .then((fresh) => tab.setContent(fresh))
          .catch(() => {});
      })
      .then((u) => { if (active) unlisten = u; });
    return () => { active = false; unlisten?.(); };
  });

  // One-time: opening .md files by dropping them on the window.
  $effect(() => {
    let active = true;
    let unlisten: (() => void) | undefined;
    void getCurrentWindow()
      .onDragDropEvent((e) => {
        if (!active || e.payload.type !== 'drop') return;
        for (const p of e.payload.paths) {
          const lower = p.toLowerCase();
          if (lower.endsWith('.md') || lower.endsWith('.markdown')) {
            void openPath(p);
          }
        }
      })
      .then((u) => { if (active) unlisten = u; });
    return () => { active = false; unlisten?.(); };
  });

  // One-time: closing the window with unsaved changes asks first.
  $effect(() => {
    let active = true;
    void getCurrentWindow().onCloseRequested(async (event) => {
      if (!active) return;
      if (store.anyDirty()) {
        const ok = await ask('You have unsaved changes. Close anyway?', { kind: 'warning', okLabel: 'Close' });
        if (!ok) event.preventDefault();
      }
    });
    return () => { active = false; };
  });

  async function openPath(p: string) {
    error = '';
    try {
      await store.open(p);
      await noteRecent(p);
      scheduleSessionSave();
      void watch(p);
    } catch (e) { error = String(e); }
  }

  function openTarget(target: string) {
    const base = store.active?.path ?? null;
    const resolved = resolveTargetPath(base, target);
    void openPath(resolved);
  }

  async function resolveEmbed(target: string): Promise<string | null> {
    const base = store.active?.path ?? null;
    const resolved = resolveTargetPath(base, target);
    try {
      const content = await readFile(resolved);
      // Do NOT pass resolveEmbed here. This nested render must leave raw
      // embed placeholders in its HTML; the single top-level expandEmbeds
      // recursion (which owns the shared ancestor chain and depth budget)
      // resolves them. Passing resolveEmbed would start a fresh unbounded
      // recursion on any self- or cross-embedding file.
      return await renderMarkdown(content, { theme: resolvedBase, expandEmbeds: false });
    } catch {
      return null;
    }
  }

  async function doOpen() {
    const picked = await pickFileToOpen();
    if (!picked) return;
    error = '';
    try {
      await store.open(picked);
      await noteRecent(picked);
      scheduleSessionSave();
      void watch(picked);
    } catch (e) { error = String(e); }
  }
  // Save to the tab's path. Explicit saves (Ctrl+S, save-all) also checkpoint
  // the change-marker baseline, clearing gutter markers; the autosave timer
  // calls with explicit:false so markers survive automatic writes.
  async function doSave(opts: { explicit?: boolean } = {}) {
    const tab = store.active;
    if (!tab) return;
    error = '';
    if (!tab.path) { doSaveAs(); return; }
    try {
      await writeFile(tab.path, tab.content);
      tab.savedContent = tab.content;
      if (opts.explicit !== false) tab.checkpoint();
      await noteRecent(tab.path);
      scheduleSessionSave();
    } catch (e) { error = String(e); }
  }
  async function doSaveAs() {
    const tab = store.active;
    if (!tab) return;
    const picked = await pickSavePath(tab.path ? tab.path.split(/[\\/]/).pop() : 'untitled.md');
    if (!picked) return;
    error = '';
    try {
      await writeFile(picked, tab.content);
      tab.path = picked;
      tab.savedContent = tab.content;
      tab.checkpoint();
      await noteRecent(picked);
      scheduleSessionSave();
      void watch(picked);
    } catch (e) { error = String(e); }
  }

  async function exportHtml() {
    const tab = store.active;
    if (!tab) return;
    error = '';
    try {
      const html = await toStandaloneHtml(tab.content, resolvedBase, settings.customCss);
      const baseName = (tab.path?.split(/[\\/]/).pop()?.replace(/\.[^.]*$/, '') || 'document');
      const picked = await pickSavePath(`${baseName}.html`);
      if (picked) await writeFile(picked, html);
    } catch (e) { error = String(e); }
  }

  function exportPdf() {
    const tab = store.active;
    if (!tab) return;
    const prev = document.title;
    document.title = tab.path ?? 'Document';
    printToPdf();
    document.title = prev;
  }

  async function closeTab(tab: TabModel) { if (tab.dirty) { const ok = await ask('Discard unsaved changes in ' + (tab.path ?? 'Untitled') + '?', { kind: 'warning', okLabel: 'Discard' }); if (!ok) return; } if (tab.path) void unwatch(tab.path); await store.close(tab); scheduleSessionSave(); }

  // Formatting toolbar actions, applied to the active editor's selection or line.
  function activeEditor() { return store.active?.editor ?? null; }
  function onBold() { const ed = activeEditor(); if (ed) surroundSelection(ed, '**', '**'); }
  function onItalic() { const ed = activeEditor(); if (ed) surroundSelection(ed, '*', '*'); }
  function onCode() { const ed = activeEditor(); if (ed) surroundSelection(ed, '`', '`'); }
  function onLink() { const ed = activeEditor(); if (ed) surroundSelection(ed, '[', '()]'); }
  function onHeading() { const ed = activeEditor(); if (ed) toggleLinePrefix(ed, '# '); }
  function onList() { const ed = activeEditor(); if (ed) toggleLinePrefix(ed, '- '); }
  function onTable() { const ed = activeEditor(); if (ed) insertTable(ed); }

  async function onNewWindow() {
    const tab = store.active;
    if (!tab || !tab.path) return;
    if (tab.dirty) {
      // The new window re-reads the file from disk, so unsaved edits here
      // would be lost without a warning.
      const ok = await ask('Open ' + tab.path + ' in a new window and discard its unsaved changes?', { kind: 'warning', okLabel: 'Discard & move' });
      if (!ok) return;
    }
    await openWindowWithFiles([tab.path], { systemTitleBar: settings.systemTitleBar });
    await store.close(tab);
    scheduleSessionSave();
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape' && zen) { zen = false; return; }
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      // Clean tab with a path still saves: with autosave on, the file is
      // current but the change-marker baseline lags, and Ctrl+S is the only
      // checkpoint gesture. The write is idempotent.
      if (dirty) (path ? doSave() : doSaveAs());
      else if (path) doSave();
    }
    if (e.ctrlKey || e.metaKey) {
      if (e.key === 'n') { e.preventDefault(); store.newUntitled(); }
      else if (e.key === 'o') { e.preventDefault(); doOpen(); }
      else if (e.key === '+' || e.key === '=') { e.preventDefault(); setZoom(contentZoom + 0.1); }
      else if (e.key === '-') { e.preventDefault(); setZoom(contentZoom - 0.1); }
      else if (e.key === '0') { e.preventDefault(); setZoom(1); }
      else if (e.shiftKey && (e.key === 'e' || e.key === 'E')) { e.preventDefault(); exportHtml(); }
      else if (e.shiftKey && (e.key === 'p' || e.key === 'P')) { e.preventDefault(); showPalette = true; }
      else if (!e.shiftKey && e.key === 'p') { e.preventDefault(); showQuickOpen = true; }
    }
  }
  window.addEventListener('keydown', onKeyDown);
</script>

{#if error}<div class="error-bar">{error}</div>{/if}
<TitleBar
  tabs={store.tabs}
  active={store.active}
  onActivate={(t) => { store.setActive(t); scheduleSessionSave(); }}
  onClose={closeTab}
  onNewTab={() => store.newUntitled()}
  onNew={() => store.newUntitled()}
  onOpen={doOpen}
  onSave={doSave}
  onSaveAs={doSaveAs}
  onNewWindow={onNewWindow}
  onExportHtml={exportHtml}
  onExportPdf={exportPdf}
  onSettings={() => (showSettings = true)}
  onAbout={onAbout}
  {dirty}
  hasTab={store.tabs.length > 0}
  {activeView}
  onView={(v) => { if (store.active) { store.active.view = v; scheduleSessionSave(); } }}
  theme={resolvedBase}
  themePref={theme}
  onTheme={setThemePref}
  {showToc}
  onToggleToc={() => (showToc = !showToc)}
  {zen}
  onZen={toggleZen}
  onHome={() => void goHome()}
  zoomPct={Math.round(contentZoom * 100)}
  onZoomIn={() => setZoom(contentZoom + 0.1)}
  onZoomOut={() => setZoom(contentZoom - 0.1)}
  onResetZoom={() => setZoom(1)}
  systemTitleBar={settings.systemTitleBar}
  onSystemTitleBar={setSystemTitleBar}
/>
{#if zen && !settings.systemTitleBar}<div class="zen-drag" data-tauri-drag-region></div>{/if}
{#if store.tabs.length === 0}
  {#if session}
    <HomeView
      recent={session.recent}
      onOpen={openPath}
      onPick={doOpen}
      onNew={() => store.newUntitled()}
      onRemove={(p) => { void mutateSession((s) => removeRecent(s, p)).then((s) => (session = s)); }}
    />
  {:else}
    <div class="empty">Loading...</div>
  {/if}
{:else}
  <SplitView model={store.active!} theme={resolvedBase} contentZoom={contentZoom} customCss={settings.customCss} onZoomBy={(d) => setZoom(contentZoom + d)} showToc={showToc} onTocSelect={() => {}} onOpenTarget={openTarget} resolveEmbed={resolveEmbed} onRatio={(r) => { if (store.active) { store.active.ratio = r; scheduleSessionSave(); } }} {onBold} {onItalic} {onHeading} {onLink} {onList} {onCode} {onTable} />
  <ImagePaste model={store.active} />
{/if}
<Settings
  open={showSettings}
  {settings}
  onUpdate={(s) => {
    const titleBarChanged = s.systemTitleBar !== settings.systemTitleBar;
    settings = s;
    void saveSettings(s);
    if (s.theme !== undefined) theme = s.theme as 'light' | 'dark' | 'system';
    if (s.zoom !== undefined) contentZoom = s.zoom;
    if (titleBarChanged) setSystemTitleBar(s.systemTitleBar);
  }}
  onClose={() => (showSettings = false)}
/>
<AboutDialog
  open={showAbout}
  version={__APP_VERSION__}
  onClose={() => (showAbout = false)}
/>
{#if update}
  <UpdateToast
    version={update.version}
    current={__APP_VERSION__}
    url={update.url}
    install={update.install}
    onRestart={() => void relaunch()}
    onDismiss={() => (update = null)}
  />
{/if}
<QuickOpen
  open={showQuickOpen}
  items={quickOpenItems}
  onSelect={(item) => { showQuickOpen = false; void openPath(item.id); }}
  onClose={() => (showQuickOpen = false)}
/>
<CommandPalette
  open={showPalette}
  commands={paletteCommands}
  onClose={() => (showPalette = false)}
/>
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
  .empty { padding: 24px; color: var(--muted, #656d76); }
  /* Zen mode hides all visible chrome; in frameless mode this invisible strip
     stays so the window can still be dragged. */
  .zen-drag {
    position: fixed; top: 0; left: 0; right: 0; height: 6px; z-index: 60;
  }
</style>
