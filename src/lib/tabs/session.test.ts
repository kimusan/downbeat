import { test, expect, vi } from 'vitest';
import { pruneRecent, sessionDefaults, addRecent, removeRecent, loadSession, mutateSession, type RecentEntry } from './session';

const { backing } = vi.hoisted(() => ({ backing: new Map<string, unknown>() }));

vi.mock('@tauri-apps/plugin-store', () => ({
  load: vi.fn(async () => ({
    get: (k: string) => Promise.resolve(backing.get(k)),
    set: (k: string, v: unknown) => { backing.set(k, v); return Promise.resolve(); },
    delete: (k: string) => { backing.delete(k); return Promise.resolve(); },
  })),
}));

test('pruneRecent caps at 12, dedupes by path keeping the first (newest) occurrence', () => {
  const entries: RecentEntry[] = [
    { path: 'a.md', mtime: 3 },
    { path: 'b.md', mtime: 2 },
    { path: 'a.md', mtime: 1 },
  ];
  const out = pruneRecent(entries, 12);
  expect(out).toEqual([{ path: 'a.md', mtime: 3 }, { path: 'b.md', mtime: 2 }]);
});

test('pruneRecent truncates to max keeping the front', () => {
  const entries: RecentEntry[] = [
    { path: 'a.md', mtime: 3 },
    { path: 'b.md', mtime: 2 },
    { path: 'c.md', mtime: 1 },
  ];
  expect(pruneRecent(entries, 2)).toEqual([
    { path: 'a.md', mtime: 3 },
    { path: 'b.md', mtime: 2 },
  ]);
});

test('sessionDefaults has empty recent and windows', () => {
  expect(sessionDefaults()).toEqual({ recent: [], windows: {} });
});

test('addRecent moves an existing path to the front and dedupes', () => {
  const s = { recent: [{ path: 'a.md', mtime: 1 }, { path: 'b.md', mtime: 2 }], windows: {} };
  const out = addRecent(s, 'b.md', 5);
  expect(out.recent).toEqual([{ path: 'b.md', mtime: 5 }, { path: 'a.md', mtime: 1 }]);
  expect(out.recent.length).toBe(2);
});

test('removeRecent drops only the matching path and keeps order', () => {
  const s = sessionDefaults();
  const withEntries = { ...s, recent: [
    { path: '/a.md', mtime: 3 },
    { path: '/b.md', mtime: 2 },
    { path: '/c.md', mtime: 1 },
  ] };
  const next = removeRecent(withEntries, '/b.md');
  expect(next.recent.map((r) => r.path)).toEqual(['/a.md', '/c.md']);
  expect(removeRecent(withEntries, '/zz.md').recent).toHaveLength(3);
});

test('mutateSession serializes overlapping writes so neither field is lost', async () => {
  backing.clear();
  const p1 = mutateSession((s) => { s.windows['a'] = { tabs: [] }; });
  const p2 = mutateSession((s) => { s.windows['b'] = { tabs: [] }; });
  const p3 = mutateSession((s) => addRecent(s, 'x.md'));
  await Promise.all([p1, p2, p3]);
  const s = await loadSession();
  expect(s.windows).toHaveProperty('a');
  expect(s.windows).toHaveProperty('b');
  expect(s.recent.map((r) => r.path)).toContain('x.md');
});
