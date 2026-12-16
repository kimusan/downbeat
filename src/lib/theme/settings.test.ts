import { test, expect } from 'vitest';
import { DEFAULT_SETTINGS, normalizeSettings } from './settings';

test('default settings have systemTitleBar false', () => {
  expect(DEFAULT_SETTINGS.systemTitleBar).toBe(false);
});

test('normalizeSettings keeps boolean systemTitleBar and defaults missing to false', () => {
  expect(normalizeSettings({ systemTitleBar: true }).systemTitleBar).toBe(true);
  expect(normalizeSettings({}).systemTitleBar).toBe(false);
  expect(normalizeSettings({ systemTitleBar: 'yes' }).systemTitleBar).toBe(false);
});
