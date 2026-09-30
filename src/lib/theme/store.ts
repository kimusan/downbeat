import { load as loadStore } from '@tauri-apps/plugin-store';

const STORE_NAME = 'settings';
const KEY = 'theme';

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
