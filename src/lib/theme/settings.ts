import { load as loadStore } from '@tauri-apps/plugin-store';
import { PRESETS, type ThemeId } from './themes';
import { parseKeybinding } from '../editor/keybinding';

export interface AppSettings {
  vim: boolean;
  wordWrap: boolean;
  autosave: boolean;
  customCss: string;
  theme: ThemeId | 'system';
  zoom: number;
  systemTitleBar: boolean;
  // Serialized keybinding ("ctrl+space") that triggers snippet autocomplete.
  // Rebindable because many systems reserve Ctrl+Space (e.g. IME switching).
  autocompleteKey: string;
  // When opening a file into a fresh instance ("Open with Downbeat" after
  // closing the app), also reopen the tabs from the last session.
  restoreLastTabs: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  vim: false,
  wordWrap: true,
  autosave: true,
  customCss: '',
  theme: 'dark',
  zoom: 1,
  systemTitleBar: false,
  autocompleteKey: 'ctrl+space',
  restoreLastTabs: false,
};

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asTheme(value: unknown): ThemeId | 'system' {
  if (typeof value !== 'string') return DEFAULT_SETTINGS.theme;
  return value === 'system' || PRESETS.some((p) => p.id === value) ? value : DEFAULT_SETTINGS.theme;
}

function asZoom(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 1;
  return Math.min(1.6, Math.max(0.8, value));
}

function asAutocompleteKey(value: unknown): string {
  if (typeof value !== 'string' || !parseKeybinding(value)) return DEFAULT_SETTINGS.autocompleteKey;
  return value;
}

// Pure: merge a partial (of any shape, e.g. straight from disk) over defaults,
// type-checking each key so a hand-edited store can never yield bad values.
export function normalizeSettings(raw: unknown): AppSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    vim: asBoolean(r.vim, DEFAULT_SETTINGS.vim),
    wordWrap: asBoolean(r.wordWrap, DEFAULT_SETTINGS.wordWrap),
    autosave: asBoolean(r.autosave, DEFAULT_SETTINGS.autosave),
    customCss: typeof r.customCss === 'string' ? r.customCss : DEFAULT_SETTINGS.customCss,
    theme: asTheme(r.theme),
    zoom: asZoom(r.zoom),
    systemTitleBar: asBoolean(r.systemTitleBar, DEFAULT_SETTINGS.systemTitleBar),
    autocompleteKey: asAutocompleteKey(r.autocompleteKey),
    restoreLastTabs: asBoolean(r.restoreLastTabs, DEFAULT_SETTINGS.restoreLastTabs),
  };
}

const STORE_NAME = 'settings';
const KEY = 'settings';

let storePromise: ReturnType<typeof loadStore> | null = null;

function store() {
  if (!storePromise) storePromise = loadStore(`${STORE_NAME}.json`, { autoSave: true });
  return storePromise;
}

export async function loadSettings(): Promise<AppSettings> {
  const s = await store();
  return normalizeSettings(await s.get<unknown>(KEY));
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const s = await store();
  await s.set(KEY, settings);
}
