<script lang="ts">
  import { icon } from './icons';
  import { ask } from '@tauri-apps/plugin-dialog';
  import type { ViewMode } from './types';

  type ThemePref = 'light' | 'dark' | 'system';

  let {
    dirty,
    hasTab,
    activeView,
    showToc,
    zen,
    theme,
    zoomPct,
    onNew,
    onOpen,
    onSave,
    onSaveAs,
    onNewWindow,
    onExportHtml,
    onExportPdf,
    onZoomIn,
    onZoomOut,
    onResetZoom,
    onView,
    onToggleToc,
    onZen,
    onTheme,
    onSettings,
  } = $props<{
    dirty: boolean;
    hasTab: boolean;
    activeView: ViewMode | null;
    showToc: boolean;
    zen: boolean;
    theme: ThemePref;
    zoomPct: number;
    onNew: () => void;
    onOpen: () => void;
    onSave: () => void;
    onSaveAs: () => void;
    onNewWindow: () => void;
    onExportHtml: () => void;
    onExportPdf: () => void;
    onZoomIn: () => void;
    onZoomOut: () => void;
    onResetZoom: () => void;
    onView: (v: ViewMode) => void;
    onToggleToc: () => void;
    onZen: () => void;
    onTheme: (t: ThemePref) => void;
    onSettings: () => void;
  }>();

  type Item =
    | { sep: true }
    | {
        sep?: false;
        icon?: 'file-plus' | 'folder' | 'save' | 'export' | 'print' | 'zoom-in' | 'zoom-out'
          | 'list-tree' | 'panel' | 'moon' | 'sun' | 'info';
        label: string;
        hint?: string;
        disabled?: boolean;
        checked?: boolean;
        action: () => void;
      };

  let openMenu = $state<string | null>(null);
  let container: HTMLDivElement;

  const modes: ViewMode[] = ['editor', 'split', 'preview'];

  const menus = $derived([
    {
      label: 'File',
      items: [
        { icon: 'file-plus', label: 'New file', hint: 'Ctrl+N', action: onNew },
        { icon: 'folder', label: 'Open...', hint: 'Ctrl+O', action: onOpen },
        { icon: 'save', label: 'Save', hint: 'Ctrl+S', disabled: !dirty, action: onSave },
        { label: 'Save As...', disabled: !hasTab, action: onSaveAs },
        { sep: true },
        { icon: 'export', label: 'Export as HTML...', hint: 'Ctrl+Shift+E', disabled: !hasTab, action: onExportHtml },
        { icon: 'print', label: 'Print / Save as PDF...', disabled: !hasTab, action: onExportPdf },
        { sep: true },
        { label: 'New window', disabled: !hasTab, action: onNewWindow },
      ] as Item[],
    },
    {
      label: 'Edit',
      items: [
        { icon: 'zoom-in', label: 'Zoom in', hint: 'Ctrl++', disabled: zoomPct >= 160, action: onZoomIn },
        { icon: 'zoom-out', label: 'Zoom out', hint: 'Ctrl+-', disabled: zoomPct <= 80, action: onZoomOut },
        { label: 'Reset zoom', hint: 'Ctrl+0', action: onResetZoom },
      ] as Item[],
    },
    {
      label: 'View',
      items: [
        ...modes.map((m) => ({ label: m[0].toUpperCase() + m.slice(1), checked: activeView === m, disabled: !hasTab, action: () => onView(m) }) as Item),
        { sep: true },
        { icon: 'panel', label: 'Table of contents', checked: showToc, action: onToggleToc },
        { icon: 'list-tree', label: 'Zen mode', hint: 'Esc', checked: zen, action: onZen },
        { sep: true },
        { icon: 'sun', label: 'Theme: light', checked: theme === 'light', action: () => onTheme('light') },
        { icon: 'moon', label: 'Theme: dark', checked: theme === 'dark', action: () => onTheme('dark') },
        { icon: 'panel', label: 'Theme: system', checked: theme === 'system', action: () => onTheme('system') },
        { sep: true },
        { label: 'Settings...', action: onSettings },
      ] as Item[],
    },
    {
      label: 'Help',
      items: [
        { icon: 'info', label: 'About Downbeat', action: () => {
          void ask('Downbeat\nA local-first markdown editor.', { title: 'About Downbeat', kind: 'info' });
        } },
      ] as Item[],
    },
  ]);

  // A group's check column only takes space when one of its items can be checked.
  const groupHasChecks = $derived(
    (menus.find((m) => m.label === openMenu)?.items ?? []).some((i) => !i.sep && 'checked' in i),
  );

  function toggleMenu(name: string) {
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

  // Arrow-key navigation inside an open menu: move focus to the next/previous
  // enabled item, wrapping around at the ends. Native `disabled` buttons are
  // not focusable, so the :not(:disabled) query skips them.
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
</script>

<div class="menubar" bind:this={container}>
  {#each menus as menu (menu.label)}
    <div class="menu-wrap">
      <button
        class="menu-btn"
        class:open={openMenu === menu.label}
        aria-haspopup="true"
        aria-expanded={openMenu === menu.label}
        onclick={() => toggleMenu(menu.label)}
      >
        {menu.label}<span class="chev">{@html icon('chevron-down')}</span>
      </button>
      {#if openMenu === menu.label}
        <div class="menu" role="menu" tabindex="-1" onkeydown={(e) => onMenuKeydown(e, e.currentTarget as HTMLDivElement)}>
          {#each menu.items as item}
            {#if item.sep}
              <div class="sep"></div>
            {:else}
              <button
                class="menu-item"
                role="menuitem"
                disabled={item.disabled ?? false}
                onclick={() => run(item)}
              >
                <span class="chk" class:show={groupHasChecks}>{#if item.checked}{@html icon('check')}{/if}</span>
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
  {/each}
</div>

<style>
  .menubar {
    display: flex; align-items: center;
    padding: 2px 6px;
    border-bottom: 1px solid var(--border, #d0d7de);
    background: var(--toolbar-bg, #f6f8fa);
    font-size: 13px;
    position: relative;
    z-index: 50;
  }
  :global(html[data-theme='dark']) .menubar { background: #161b22; }
  .menu-wrap { position: relative; }
  .menu-btn {
    display: flex; align-items: center; gap: 4px;
    border: none; background: transparent;
    padding: 4px 8px; font-size: 13px; cursor: pointer;
    border-radius: 6px;
    color: inherit;
  }
  .menu-btn:hover, .menu-btn.open { background: var(--border, #d0d7de); }
  .chev { display: inline-flex; opacity: 0.6; }
  .menu {
    position: absolute; top: 100%; left: 0;
    background: #ffffff;
    color: #1f2328;
    border: 1px solid var(--border, #d0d7de);
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.15);
    border-radius: 6px;
    min-width: 220px;
    padding: 4px;
    z-index: 100;
  }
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
  .chk:not(.show) { display: none; }
  .lbl { white-space: nowrap; }
  .spacer { flex: 1; }
  .hint { opacity: 0.55; font-size: 12px; white-space: nowrap; }
  .sep { height: 1px; background: var(--border, #d0d7de); margin: 4px 6px; }
</style>
