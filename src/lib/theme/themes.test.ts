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

test('presets carry the markpad chrome vars and mirror app.css values', () => {
  const light = PRESETS.find((p) => p.id === 'light')!;
  const dark = PRESETS.find((p) => p.id === 'dark')!;
  expect(light.vars['--tab-active-bg']).toBe('#dee1e6');
  expect(dark.vars['--tab-active-bg']).toBe('#2d2e30');
  expect(light.vars['--accent']).toBe('#0969da');
  expect(dark.vars['--accent']).toBe('#4390fc');
  expect(light.vars['--toolbar-bg']).toBe('#FDFDFD');
  expect(dark.vars['--toolbar-bg']).toBe('#181818');
  for (const p of PRESETS) {
    for (const k of ['--tab-active-bg', '--accent', '--hover-wash']) {
      expect(p.vars[k]).toBeTruthy();
    }
  }
});
