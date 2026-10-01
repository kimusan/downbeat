import { load as loadStore } from '@tauri-apps/plugin-store';

const STORE_NAME = 'settings';
const KEY = 'theme';
const ZOOM_KEY = 'zoom';

let storePromise: ReturnType<typeof loadStore> | null = null;

function store() {
  if (!storePromise) storePromise = loadStore(`${STORE_NAME}.json`, { autoSave: true });
  return storePromise;
}

export async function loadTheme(): Promise<'light' | 'dark' | null> {
  const s = await store();
  const value = await s.get<string | null>(KEY);
  return value === 'light' || value === 'dark' ? value : null;
}

export async function saveTheme(t: 'light' | 'dark'): Promise<void> {
  const s = await store();
  await s.set(KEY, t);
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
