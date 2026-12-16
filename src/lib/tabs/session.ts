import { load as loadStore } from '@tauri-apps/plugin-store';

export interface RecentEntry {
  path: string;
  mtime: number;
}

export interface WindowTab {
  path: string;
  view: 'split' | 'editor' | 'preview';
  ratio: number;
}

export interface WindowEntry {
  tabs: WindowTab[];
  active?: string;
}

export interface Session {
  recent: RecentEntry[];
  windows: Record<string, WindowEntry>;
}

const STORE_NAME = 'session.json';
const MAX_RECENT = 12;

let storePromise: ReturnType<typeof loadStore> | null = null;

function store() {
  if (!storePromise) storePromise = loadStore(STORE_NAME, { autoSave: true });
  return storePromise;
}

export function sessionDefaults(): Session {
  return { recent: [], windows: {} };
}

export function pruneRecent(entries: RecentEntry[], max = MAX_RECENT): RecentEntry[] {
  const seen = new Map<string, RecentEntry>();
  for (const e of entries) {
    if (!seen.has(e.path)) seen.set(e.path, e);
  }
  return [...seen.values()].slice(0, max);
}

export function addRecent(session: Session, path: string, mtime = Date.now()): Session {
  const rest = session.recent.filter((e) => e.path !== path);
  return { ...session, recent: pruneRecent([{ path, mtime }, ...rest]) };
}

export function removeRecent(session: Session, path: string): Session {
  return { ...session, recent: session.recent.filter((e) => e.path !== path) };
}

export async function loadSession(): Promise<Session> {
  const s = await store();
  const data = (await s.get<Session | null>('session')) ?? sessionDefaults();
  return {
    recent: Array.isArray(data.recent) ? data.recent : [],
    windows: data.windows && typeof data.windows === 'object' ? data.windows : {},
  };
}

export async function saveSession(session: Session): Promise<void> {
  const s = await store();
  await s.set('session', session);
}

// Serialize session writes: each mutation reads the latest saved state,
// applies fn, and writes the result before the next one runs. Without
// this, two overlapping save paths could read the same base and the
// later write would drop the earlier field.
let chain: Promise<unknown> = Promise.resolve();

export function mutateSession(fn: (s: Session) => Session | void): Promise<Session> {
  const run = chain.then(async () => {
    const s = await loadSession();
    const next = fn(s) ?? s;
    await saveSession(next);
    return next;
  });
  chain = run.then(() => undefined, () => undefined);
  return run;
}
