import { test, expect, vi } from 'vitest';
import { TabsStore } from './TabsStore.svelte';

// TabModel imports createEditor from monacoSetup at module scope, and the
// monaco ESM touches `window` at top level. The tests never call ensureEditor,
// so mock the module to keep the suite running in the node environment.
vi.mock('../editor/monacoSetup', () => ({
  createEditor: vi.fn(),
  setEditorTheme: vi.fn(),
}));

function makeStore(readFile: (p: string) => Promise<string>) {
  return new TabsStore({ readFile });
}

test('open reads content and sets path and active', async () => {
  const store = makeStore(async (p) => `content of ${p}`);
  const tab = await store.open('a.md');
  expect(tab.path).toBe('a.md');
  expect(tab.content).toBe('content of a.md');
  expect(store.active).toBe(tab);
});

test('open of same path activates existing tab without re-reading', async () => {
  let reads = 0;
  const store = makeStore(async (p) => { reads++; return `c${p}`; });
  const t1 = await store.open('a.md');
  const t2 = await store.open('a.md');
  expect(t2).toBe(t1);
  expect(store.tabs.length).toBe(1);
  expect(reads).toBe(1);
});

test('newUntitled creates a clean tab with null path', () => {
  const store = makeStore(async () => '');
  const tab = store.newUntitled();
  expect(tab.path).toBeNull();
  expect(tab.content).toBe('');
  expect(tab.dirty).toBe(false);
});

test('dirty reflects content differing from savedContent', async () => {
  const store = makeStore(async (p) => 'original');
  const tab = await store.open('a.md');
  expect(tab.dirty).toBe(false);
  tab.content = 'edited';
  expect(tab.dirty).toBe(true);
  expect(store.dirty).toBe(true);
});

test('snapshot returns plain data with paths and active', async () => {
  const store = makeStore(async (p) => `c${p}`);
  await store.open('a.md');
  await store.open('b.md');
  const snap = store.snapshot();
  expect(snap).toEqual([
    { path: 'a.md', view: 'split', ratio: 0.5, active: false, cursor: { line: 1, col: 1 }, isExternal: false },
    { path: 'b.md', view: 'split', ratio: 0.5, active: true, cursor: { line: 1, col: 1 }, isExternal: false },
  ]);
});

test('close of a clean tab removes it and moves active', async () => {
  const store = makeStore(async (p) => `c${p}`);
  const a = await store.open('a.md');
  await store.open('b.md');
  const ok = await store.close(a);
  expect(ok).toBe(true);
  expect(store.tabs.length).toBe(1);
  expect(store.active?.path).toBe('b.md');
});

test('setContent on a clean tab updates content and savedContent', async () => {
  const store = makeStore(async (p) => 'original');
  const tab = await store.open('a.md');
  tab.setContent('external');
  expect(tab.content).toBe('external');
  expect(tab.savedContent).toBe('external');
  expect(tab.dirty).toBe(false);
});

test('setContent on a dirty tab does not clobber, sets isExternal', async () => {
  const store = makeStore(async (p) => 'original');
  const tab = await store.open('a.md');
  tab.content = 'my edit';
  expect(tab.dirty).toBe(true);
  tab.setContent('external');
  expect(tab.content).toBe('my edit');
  expect(tab.isExternal).toBe(true);
});

test('reload applies an external value, clears dirty and isExternal', async () => {
  const store = makeStore(async () => 'original');
  const tab = await store.open('a.md');
  tab.content = 'my edit';
  expect(tab.dirty).toBe(true);
  tab.isExternal = true;
  tab.reload('from-disk');
  expect(tab.content).toBe('from-disk');
  expect(tab.savedContent).toBe('from-disk');
  expect(tab.dirty).toBe(false);
  expect(tab.isExternal).toBe(false);
});

test('marker baseline follows loads and reloads, and only checkpoint moves it forward', async () => {
  const store = makeStore(async () => 'original');
  const tab = await store.open('a.md');
  expect(tab.markerBaseline).toBe('original');
  tab.content = 'my edit';
  expect(tab.markerBaseline).toBe('original'); // typing never moves the baseline
  tab.checkpoint(); // explicit save
  expect(tab.markerBaseline).toBe('my edit');
  tab.content = 'more';
  tab.reload('from-disk'); // user-accepted reload resets it
  expect(tab.markerBaseline).toBe('from-disk');
});

test('setContent on a clean tab resets the marker baseline', async () => {
  const store = makeStore(async () => 'original');
  const tab = await store.open('a.md');
  tab.setContent('external');
  expect(tab.markerBaseline).toBe('external');
});
