<script lang="ts">
  import { icon } from './icons';
  import TabStrip from './TabStrip.svelte';
  import type { TabModel } from '../tabs/TabModel.svelte';
  import type { ViewMode } from './types';
  import { getCurrentWindow } from '@tauri-apps/api/window';

  type ThemePref = 'light' | 'dark' | 'system';

  let {
    tabs,
    active,
    onActivate,
    onClose,
    onNewTab,
    onNew,
    onOpen,
    onSave,
    onSaveAs,
    onNewWindow,
    onExportHtml,
    onExportPdf,
    onSettings,
    onAbout,
    dirty,
    hasTab,
    activeView,
    onView,
    theme,
    themePref,
    onTheme,
    showToc,
    onToggleToc,
    zen,
    onZen,
    onHome,
    zoomPct,
    onZoomIn,
    onZoomOut,
    onResetZoom,
    systemTitleBar,
    onSystemTitleBar,
  } = $props<{
    tabs: TabModel[];
    active: TabModel | null;
    onActivate: (tab: TabModel) => void;
    onClose: (tab: TabModel) => void;
    onNewTab: () => void;
    onNew: () => void;
    onOpen: () => void;
    onSave: () => void;
    onSaveAs: () => void;
    onNewWindow: () => void;
    onExportHtml: () => void;
    onExportPdf: () => void;
    onSettings: () => void;
    onAbout: () => void;
    dirty: boolean;
    hasTab: boolean;
    activeView: ViewMode | null;
    onView: (v: ViewMode) => void;
    theme: 'light' | 'dark';
    themePref: ThemePref;
    onTheme: (t: ThemePref) => void;
    showToc: boolean;
    onToggleToc: () => void;
    zen: boolean;
    onZen: () => void;
    onHome: () => void;
    zoomPct: number;
    onZoomIn: () => void;
    onZoomOut: () => void;
    onResetZoom: () => void;
    systemTitleBar: boolean;
    onSystemTitleBar: (v: boolean) => void;
  }>();

  const modes: { id: ViewMode; label: string; icon: 'pencil' | 'split' | 'eye' }[] = [
    { id: 'editor', label: 'Editor', icon: 'pencil' },
    { id: 'split', label: 'Split', icon: 'split' },
    { id: 'preview', label: 'Preview', icon: 'eye' },
  ];
  const themePrefs: { id: ThemePref; label: string }[] = [
    { id: 'light', label: 'Light' },
    { id: 'dark', label: 'Dark' },
    { id: 'system', label: 'System' },
  ];

  let openMenu = $state<'file' | 'kebab' | null>(null);
  let container: HTMLDivElement;
  let maximized = $state(false);

  type Item =
    | { sep: true }
    | {
        sep?: false;
        icon?: 'file-plus' | 'folder' | 'save' | 'export' | 'print' | 'zoom-in' | 'zoom-out'
          | 'sun' | 'moon' | 'panel' | 'list-tree' | 'info' | 'check';
        label: string;
        hint?: string;
        disabled?: boolean;
        checked?: boolean;
        action: () => void;
      };

  const fileItems = $derived([
    { icon: 'file-plus', label: 'New file', hint: 'Ctrl+N', action: onNew },
    { icon: 'folder', label: 'Open...', hint: 'Ctrl+O', action: onOpen },
    { icon: 'save', label: 'Save', hint: 'Ctrl+S', disabled: !dirty, action: onSave },
    { label: 'Save As...', disabled: !hasTab, action: onSaveAs },
    { sep: true } as Item,
    { icon: 'export', label: 'Export as HTML...', hint: 'Ctrl+Shift+E', disabled: !hasTab, action: onExportHtml },
    { icon: 'print', label: 'Print / Save as PDF...', disabled: !hasTab, action: onExportPdf },
    { sep: true } as Item,
    { label: 'New window', disabled: !hasTab, action: onNewWindow },
    { sep: true } as Item,
    { label: 'Settings...', action: onSettings },
    { icon: 'info', label: 'About Downbeat', action: onAbout },
  ] as Item[]);

  const kebabItems = $derived([
    { icon: 'zoom-in', label: 'Zoom in', hint: `${zoomPct}%`, disabled: zoomPct >= 160, action: onZoomIn },
    { icon: 'zoom-out', label: 'Zoom out', hint: `${zoomPct}%`, disabled: zoomPct <= 80, action: onZoomOut },
    { label: 'Reset zoom', hint: 'Ctrl+0', disabled: zoomPct === 100, action: onResetZoom },
    { sep: true } as Item,
    ...themePrefs.map((t) => ({
      icon: t.id === 'light' ? ('sun' as const) : t.id === 'dark' ? ('moon' as const) : ('panel' as const),
      label: `Theme: ${t.label}`,
      checked: themePref === t.id,
      action: () => onTheme(t.id),
    })),
    { sep: true } as Item,
    { icon: 'list-tree', label: 'Zen mode', hint: 'Esc', checked: zen, action: onZen },
    { icon: 'panel', label: 'Table of contents', checked: showToc, action: onToggleToc },
    { label: 'Use system title bar', checked: systemTitleBar, action: () => onSystemTitleBar(!systemTitleBar) },
    { sep: true } as Item,
    { label: 'Settings...', action: onSettings },
  ] as Item[]);

  function toggleMenu(name: 'file' | 'kebab') {
    openMenu = openMenu === name ? null : name;
  }
  function closeMenu() {
    openMenu = null;
  }
  function run(item: Exclude<Item, { sep: true }>) {
    closeMenu();
    item.action();
  }

  $effect(() => {
    if (openMenu === null) return;
    function onDocClick(e: MouseEvent) {
      if (container && !container.contains(e.target as Node)) closeMenu();
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation(); // don't also trigger window-level Escape (zen exit)
        closeMenu();
      }
    }
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  });

  // Arrow-key navigation inside an open menu, mirroring the old MenuBar.
  function onMenuKeydown(e: KeyboardEvent, menuEl: HTMLDivElement) {
    const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End'];
    if (!keys.includes(e.key)) return;
    const items = [...menuEl.querySelectorAll<HTMLButtonElement>('button.menu-item:not(:disabled)')];
    if (items.length === 0) return;
    const idx = items.indexOf(document.activeElement as HTMLButtonElement);
    let next: number;
    if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = items.length - 1;
    else if (idx === -1) next = e.key === 'ArrowDown' ? 0 : items.length - 1;
    else next = e.key === 'ArrowDown'
      ? (idx + 1) % items.length
      : (idx - 1 + items.length) % items.length;
    e.preventDefault();
    items[next].focus();
  }

  // Maximize state: refresh on window focus so external un/maximize stays in sync.
  $effect(() => {
    let active = true;
    void getCurrentWindow().onFocusChanged(async () => {
      try { maximized = await getCurrentWindow().isMaximized(); } catch {}
    }).then((u) => { if (!active) u(); });
    return () => { active = false; };
  });

  async function toggleMaximize() {
    await getCurrentWindow().toggleMaximize();
    try { maximized = await getCurrentWindow().isMaximized(); } catch {}
  }

  // Double-click on the row background or a drag region toggles maximize —
  // never when the target is a tab, button, or other control. Inactive in
  // systemTitleBar mode, where the native title bar owns these gestures.
  function onRowDblClick(e: MouseEvent) {
    if (systemTitleBar) return;
    const t = e.target as HTMLElement;
    if (t === e.currentTarget || t.hasAttribute('data-tauri-drag-region')) {
      void toggleMaximize();
    }
  }
</script>

<div class="titlebar" bind:this={container} role="presentation" data-tauri-drag-region={systemTitleBar ? undefined : ''} ondblclick={onRowDblClick}>
  <div class="left">
    <button
      class="logo-btn"
      class:open={openMenu === 'file'}
      aria-haspopup="true"
      aria-expanded={openMenu === 'file'}
      title="File"
      onclick={() => toggleMenu('file')}
    >{@html icon('logo')}</button>
    {#if openMenu === 'file'}
      <div class="menu" role="menu" tabindex="-1" onkeydown={(e) => onMenuKeydown(e, e.currentTarget as HTMLDivElement)}>
        {#each fileItems as item}
          {#if item.sep}
            <div class="sep"></div>
          {:else}
            <button
              class="menu-item"
              role="menuitem"
              disabled={item.disabled ?? false}
              onclick={() => run(item)}
            >
              <span class="chk">{#if item.checked}{@html icon('check')}{/if}</span>
              {#if item.icon}<span class="g">{@html icon(item.icon)}</span>{/if}
              <span class="lbl">{item.label}</span>
              <span class="spacer"></span>
              {#if item.hint}<span class="hint">{item.hint}</span>{/if}
            </button>
          {/if}
        {/each}
      </div>
    {/if}
    <TabStrip {tabs} {active} {onActivate} {onClose} onNew={onNewTab} draggable={!systemTitleBar} />
  </div>
  <div class="cluster">
    <button class="iconbtn" onclick={onHome} title="Home">{@html icon('home')}</button>
    <button class="iconbtn" onclick={() => onTheme(theme === 'dark' ? 'light' : 'dark')} title="Toggle theme">
      {@html icon(theme === 'dark' ? 'sun' : 'moon')}
    </button>
    <button class="iconbtn" class:active={showToc} onclick={onToggleToc} title="Table of contents">{@html icon('panel')}</button>
    <button class="iconbtn" class:active={zen} onclick={onZen} title="Zen mode (Esc to exit)">{@html icon('list-tree')}</button>
    <div class="menu-wrap">
      <button
        class="iconbtn"
        class:open={openMenu === 'kebab'}
        aria-haspopup="true"
        aria-expanded={openMenu === 'kebab'}
        title="More"
        onclick={() => toggleMenu('kebab')}
      >{@html icon('kebab')}</button>
      {#if openMenu === 'kebab'}
        <div class="menu right" role="menu" tabindex="-1" onkeydown={(e) => onMenuKeydown(e, e.currentTarget as HTMLDivElement)}>
          {#each kebabItems as item}
            {#if item.sep}
              <div class="sep"></div>
            {:else}
              <button
                class="menu-item"
                role="menuitem"
                disabled={item.disabled ?? false}
                onclick={() => run(item)}
              >
                <span class="chk">{#if item.checked}{@html icon('check')}{/if}</span>
                {#if item.icon}<span class="g">{@html icon(item.icon)}</span>{/if}
                <span class="lbl">{item.label}</span>
                <span class="spacer"></span>
                {#if item.hint}<span class="hint">{item.hint}</span>{/if}
              </button>
            {/if}
          {/each}
        </div>
      {/if}
    </div>
    <div class="modes" role="group" aria-label="View mode" class:disabled={!hasTab}>
      {#each modes as m}
        <button
          class:active={activeView === m.id}
          onclick={() => onView(m.id)}
          title={m.label}
          aria-label={m.label}
        >{@html icon(m.icon)}</button>
      {/each}
    </div>
  </div>
  {#if !systemTitleBar}
    <div class="winctl">
      <button class="winbtn" onclick={() => void getCurrentWindow().minimize()} title="Minimize" aria-label="Minimize">
        <span class="glyph">{@html icon('minimize')}</span>
      </button>
      <button class="winbtn" onclick={() => void toggleMaximize()} title="{maximized ? 'Restore' : 'Maximize'}" aria-label={maximized ? 'Restore' : 'Maximize'}>
        <span class="glyph">{@html icon(maximized ? 'restore' : 'maximize')}</span>
      </button>
      <button class="winbtn close" onclick={() => void getCurrentWindow().close()} title="Close" aria-label="Close">
        <span class="glyph">{@html icon('close')}</span>
      </button>
    </div>
  {/if}
</div>

<style>
  .titlebar {
    display: flex; align-items: center;
    height: 36px; flex: 0 0 36px;
    padding-left: 4px;
    border-bottom: 1px solid var(--border, #d0d7de);
    background: var(--toolbar-bg, #FDFDFD);
    font-size: 12px;
    position: relative;
    z-index: 50;
    user-select: none;
  }
  .left {
    display: flex; align-items: center; gap: 4px;
    flex: 1; min-width: 0;
  }
  .logo-btn, .iconbtn {
    display: flex; align-items: center; justify-content: center;
    width: 28px; height: 28px; flex-shrink: 0;
    padding: 0; border: none; border-radius: 4px;
    background: transparent; color: var(--muted, #656d76); cursor: pointer;
  }
  .logo-btn :global(svg), .iconbtn :global(svg) { width: 14px; height: 14px; }
  .logo-btn:hover, .iconbtn:hover, .logo-btn.open, .iconbtn.open {
    background: var(--hover-wash, rgba(51,54,56,0.05));
    color: inherit;
  }
  .iconbtn.active { background: var(--tab-active-bg, #dee1e6); color: inherit; }
  .cluster {
    display: flex; align-items: center; gap: 4px;
    margin-left: auto; margin-right: 8px;
  }
  .menu-wrap { position: relative; display: flex; }
  .menu {
    position: absolute; top: 100%; left: 0;
    background: #ffffff;
    color: #1f2328;
    border: 1px solid var(--border, #d0d7de);
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.15);
    border-radius: 6px;
    min-width: 230px;
    padding: 4px;
    z-index: 100;
  }
  .menu.right { left: auto; right: 0; }
  :global(html[data-theme='dark']) .menu { background: #1c2128; color: #e6edf3; }
  .menu-item {
    display: flex; align-items: center; gap: 8px;
    width: 100%;
    border: none; background: transparent;
    padding: 5px 8px; font-size: 13px; cursor: pointer;
    border-radius: 4px;
    text-align: left;
    color: inherit;
  }
  .menu-item:hover:not(:disabled) { background: var(--border, #d0d7de); }
  .menu-item:global(:disabled) { opacity: 0.45; cursor: default; }
  .g { display: inline-flex; flex-shrink: 0; opacity: 0.85; }
  .chk { display: inline-flex; width: 16px; flex-shrink: 0; }
  .lbl { white-space: nowrap; }
  .spacer { flex: 1; }
  .hint { opacity: 0.55; font-size: 12px; white-space: nowrap; }
  .sep { height: 1px; background: var(--border, #d0d7de); margin: 4px 6px; }
  .modes {
    display: flex; border: 1px solid var(--border, #d0d7de); border-radius: 6px;
    overflow: hidden; margin-left: 4px;
  }
  .modes button {
    display: flex; align-items: center; justify-content: center;
    border: none; background: transparent; padding: 0 10px; height: 24px; min-width: 26px;
    cursor: pointer; font-size: 12px; color: inherit;
  }
  .modes button :global(svg) { width: 14px; height: 14px; }
  .modes button.active { background: var(--tab-active-bg, #dee1e6); }
  .modes.disabled { opacity: 0.5; pointer-events: none; }
  .winctl { display: flex; align-self: stretch; }
  .winbtn {
    display: flex; align-items: center; justify-content: center;
    width: 46px; height: 100%;
    border: none; background: transparent; color: inherit; cursor: pointer;
  }
  .winbtn .glyph :global(svg) { width: 12px; height: 12px; }
  .winbtn:hover { background: var(--hover-wash, rgba(51,54,56,0.05)); }
  .winbtn.close:hover { background: #e81123; color: #ffffff; }
</style>
