<script lang="ts">
  import type { AppSettings } from '../theme/settings';
  import { parseKeybinding, formatKeybinding } from '../editor/keybinding';

  let { open, settings, onUpdate, onClose } = $props<{
    open: boolean;
    settings: AppSettings;
    onUpdate: (s: AppSettings) => void;
    onClose: () => void;
  }>();

  let firstControl = $state<HTMLInputElement | null>(null);
  let cssEl = $state<HTMLTextAreaElement | null>(null);

  // Autocomplete trigger capture: the button eats the next keydown and turns
  // it into the serialized binding. Bare modifier presses wait for a real
  // key; Escape cancels; anything the parser rejects keeps the capture open.
  let capturing = $state(false);
  const autocompleteLabel = $derived.by(() => {
    const p = parseKeybinding(settings.autocompleteKey);
    return p ? formatKeybinding(p) : settings.autocompleteKey;
  });

  function onCaptureKeydown(e: KeyboardEvent) {
    if (!capturing) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') {
      capturing = false;
      return;
    }
    if (e.key === 'Control' || e.key === 'Alt' || e.key === 'Shift' || e.key === 'Meta') return;
    const mods = [
      e.ctrlKey && 'ctrl',
      e.altKey && 'alt',
      e.shiftKey && 'shift',
      e.metaKey && 'meta',
    ].filter(Boolean);
    const key = e.key === ' ' ? 'space' : e.key.toLowerCase();
    const serialized = [...mods, key].join('+');
    if (parseKeybinding(serialized)) {
      onUpdate({ ...settings, autocompleteKey: serialized });
      capturing = false;
    }
  }

  // The CSS textarea is uncontrolled; re-seed it when the panel (re)opens or
  // the prop changes behind it. Guarded so a user's in-progress typing
  // (prop already equal to the textarea value) is not disturbed.
  $effect(() => {
    void open;
    void settings.customCss;
    if (open && cssEl && cssEl.value !== settings.customCss) {
      cssEl.value = settings.customCss;
    }
  });

  // Focus the first control when the dialog opens.
  $effect(() => {
    if (!open) return;
    const t = setTimeout(() => { firstControl?.focus(); }, 0);
    return () => clearTimeout(t);
  });

  // Escape closes the panel, but only while it is open.
  $effect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation(); // don't also trigger window-level Escape (zen exit)
        onClose();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });
</script>

{#if open}
  <div class="overlay">
    <button type="button" class="backdrop" onclick={onClose} aria-label="Close settings"></button>
    <div class="card" role="dialog" aria-modal="true" aria-label="Settings">
      <header>
        <h2>Settings</h2>
        <button type="button" class="close" onclick={onClose} aria-label="Close settings">
          ×
        </button>
      </header>

      <section aria-label="Appearance">
        <h3>Appearance</h3>
        <div class="row">
          <span class="lbl">Theme</span>
          <div class="radios" role="radiogroup" aria-label="Theme">
            <label class="radio">
              <input
                type="radio"
                name="db-settings-theme"
                value="light"
                checked={settings.theme === 'light'}
                bind:this={firstControl}
                onchange={() => onUpdate({ ...settings, theme: 'light' })}
              />
              <span>Light</span>
            </label>
            {#each ['dark', 'system'] as t (t)}
              <label class="radio">
                <input
                  type="radio"
                  name="db-settings-theme"
                  value={t}
                  checked={settings.theme === t}
                  onchange={() => onUpdate({ ...settings, theme: t })}
                />
                <span>{t[0].toUpperCase() + t.slice(1)}</span>
              </label>
            {/each}
          </div>
        </div>
        <div class="row">
          <span class="lbl">Zoom</span>
          <div class="zoom">
            <input
              type="range"
              min="80"
              max="160"
              step="10"
              value={Math.round(settings.zoom * 100)}
              aria-label="Zoom"
              oninput={(e) => onUpdate({ ...settings, zoom: e.currentTarget.valueAsNumber / 100 })}
            />
            <output>{Math.round(settings.zoom * 100)}%</output>
          </div>
        </div>
      </section>

      <section aria-label="Editor">
        <h3>Editor</h3>
        <label class="check">
          <input
            type="checkbox"
            checked={settings.vim}
            onchange={(e) => onUpdate({ ...settings, vim: e.currentTarget.checked })}
          />
          <span>Vim mode</span>
        </label>
        <label class="check">
          <input
            type="checkbox"
            checked={settings.wordWrap}
            onchange={(e) => onUpdate({ ...settings, wordWrap: e.currentTarget.checked })}
          />
          <span>Word wrap</span>
        </label>
        <div class="row">
          <span class="lbl">Autocomplete key</span>
          <button
            type="button"
            class="keycap"
            class:capturing
            title="Click, then press the keys to trigger snippet autocomplete"
            onclick={() => (capturing = !capturing)}
            onkeydown={onCaptureKeydown}
          >{capturing ? 'Press keys, Esc to cancel' : autocompleteLabel}</button>
        </div>
      </section>

      <section aria-label="Behavior">
        <h3>Behavior</h3>
        <label class="check">
          <input
            type="checkbox"
            checked={settings.autosave}
            onchange={(e) => onUpdate({ ...settings, autosave: e.currentTarget.checked })}
          />
          <span>Autosave</span>
        </label>
        <label class="check">
          <input
            type="checkbox"
            checked={settings.systemTitleBar}
            onchange={(e) => onUpdate({ ...settings, systemTitleBar: e.currentTarget.checked })}
          />
          <span>Use system title bar</span>
        </label>
        <label class="check">
          <input
            type="checkbox"
            checked={settings.restoreLastTabs}
            onchange={(e) => onUpdate({ ...settings, restoreLastTabs: e.currentTarget.checked })}
          />
          <span>Reopen previous tabs when opening a file</span>
        </label>
      </section>

      <section aria-label="Preview">
        <h3>Preview</h3>
        <label class="field" for="db-custom-css-input">
          <span class="lbl">Custom CSS</span>
          <textarea
            id="db-custom-css-input"
            rows="6"
            placeholder="Add CSS for the preview"
            oninput={(e) => onUpdate({ ...settings, customCss: e.currentTarget.value })}
            bind:this={cssEl}
          ></textarea>
        </label>
      </section>
    </div>
  </div>
{/if}

<style>
  .overlay {
    position: fixed;
    inset: 0;
    z-index: 100;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
  }
  /* Lightbox pattern: a real button behind the card. Clicks outside the card
     land on it and close the panel; clicks inside never reach it. */
  .backdrop {
    position: absolute;
    inset: 0;
    border: 0;
    padding: 0;
    background: rgba(0, 0, 0, 0.45);
    cursor: default;
  }
  .card {
    position: relative;
    width: min(480px, 100%);
    max-height: min(720px, 100%);
    overflow-y: auto;
    background: var(--toolbar-bg, #f6f8fa);
    color: inherit;
    border: 1px solid var(--border, #d0d7de);
    border-radius: 8px;
    box-shadow: 0 12px 32px rgb(0 0 0 / 0.25);
    padding: 16px 20px 20px;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }
  h2 { margin: 0; font-size: 16px; }
  .close {
    border: none;
    background: transparent;
    font-size: 18px;
    line-height: 1;
    padding: 4px 8px;
    border-radius: 6px;
    cursor: pointer;
    color: inherit;
  }
  .close:hover { background: var(--border, #d0d7de); }
  section { margin-top: 14px; }
  h3 {
    margin: 0 0 8px;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--muted, #656d76);
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 8px;
  }
  .lbl { font-size: 13px; }
  .keycap {
    border: 1px solid var(--border, #d0d7de);
    border-radius: 6px;
    background: var(--bg, #ffffff);
    color: inherit;
    font: inherit;
    font-size: 12px;
    padding: 4px 10px;
    cursor: pointer;
    min-width: 120px;
  }
  .keycap.capturing {
    border-color: var(--accent, #0969da);
    color: var(--accent, #0969da);
  }
  .zoom { display: flex; align-items: center; gap: 8px; }
  .zoom input[type='range'] { width: 140px; accent-color: var(--accent, #0969da); }
  .zoom output { font-size: 13px; min-width: 4ch; text-align: right; }
  .radios { display: flex; gap: 12px; }
  .radio {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 13px;
    cursor: pointer;
  }
  .check {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 13px;
    cursor: pointer;
    margin-bottom: 8px;
  }
  .field { display: block; }
  .field .lbl { display: block; margin-bottom: 4px; }
  textarea {
    width: 100%;
    box-sizing: border-box;
    font: 12px/1.5 ui-monospace, 'Cascadia Code', Menlo, Consolas, monospace;
    padding: 8px;
    border: 1px solid var(--border, #d0d7de);
    border-radius: 6px;
    background: transparent;
    color: inherit;
    resize: vertical;
  }
  textarea:focus-visible,
  .close:focus-visible {
    outline: 2px solid var(--callout-note, #0969da);
    outline-offset: 1px;
  }
</style>
