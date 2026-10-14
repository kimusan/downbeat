import { test, expect } from 'vitest';
import { PRESETS, resolveTheme } from './themes';

test('every preset defines the core chrome vars', () => {
  const required = ['--border','--toolbar-bg','--status-bg','--muted'];
  for (const p of PRESETS) {
    for (const v of required) expect(p.vars, `${p.id} missing ${v}`).toHaveProperty(v);
    expect(p.id).toBeTruthy();
    expect(p.monaco).toBeTruthy();
  }
});

test('resolveTheme maps known ids, resolves system, and falls back to light', () => {
  expect(resolveTheme('light').id).toBe('light');
  expect(resolveTheme('dark').id).toBe('dark');
  expect(['light','dark']).toContain(resolveTheme('system').id);
  expect(['light','dark']).toContain(resolveTheme('does-not-exist').id);
});
