import { test, expect } from 'vitest';
import { PRESETS } from './themes';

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
