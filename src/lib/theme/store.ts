import { load as loadStore } from '@tauri-apps/plugin-store';
import { PRESETS, type ThemeId } from './themes';

const STORE_NAME = 'settings';
const KEY = 'theme';
const ZOOM_KEY = 'zoom';

let storePromise: ReturnType<typeof loadStore> | null = null;

function store() {
  if (!storePromise) storePromise = loadStore(`${STORE_NAME}.json`, { autoSave: true });
  return storePromise;
}

export async function loadTheme(): Promise<ThemeId | 'system' | null> {
  const s = await store();
  const value = await s.get<string | null>(KEY);
  if (typeof value !== 'string') return null;
  return value === 'system' || PRESETS.some((p) => p.id === value) ? value : null;
}

export async function saveTheme(id: ThemeId | 'system'): Promise<void> {
  const s = await store();
  await s.set(KEY, id);
}

export async function loadZoom(): Promise<number | null> {
  const s = await store();
  const value = await s.get<number | null>(ZOOM_KEY);
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export async function saveZoom(z: number): Promise<void> {
  const s = await store();
  await s.set(ZOOM_KEY, z);
}
