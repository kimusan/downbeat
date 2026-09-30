import { test, expect } from 'vitest';
import { pruneRecent, sessionDefaults, addRecent, type RecentEntry } from './session';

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
