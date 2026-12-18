import { test, expect } from 'vitest';
import { DEFAULT_SETTINGS, normalizeSettings } from './settings';

test('normalizeSettings fills missing keys with defaults', () => {
  expect(normalizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
  expect(normalizeSettings({ vim: true })).toMatchObject({ ...DEFAULT_SETTINGS, vim: true });
});

test('normalizeSettings clamps zoom into range and ignores bad types', () => {
  expect(normalizeSettings({ zoom: 99 }).zoom).toBe(1.6);
  expect(normalizeSettings({ zoom: -1 }).zoom).toBe(0.8);
  expect(normalizeSettings({ vim: 'nope' as unknown as boolean }).vim).toBe(false);
});

test('default settings have systemTitleBar false', () => {
  expect(DEFAULT_SETTINGS.systemTitleBar).toBe(false);
});

test('dark theme is the default', () => {
  expect(DEFAULT_SETTINGS.theme).toBe('dark');
  expect(normalizeSettings({}).theme).toBe('dark');
  expect(normalizeSettings({ theme: 'bogus' }).theme).toBe('dark');
  expect(normalizeSettings({ theme: 'system' }).theme).toBe('system');
  expect(normalizeSettings({ theme: 'light' }).theme).toBe('light');
});

test('normalizeSettings keeps boolean systemTitleBar and defaults missing to false', () => {
  expect(normalizeSettings({ systemTitleBar: true }).systemTitleBar).toBe(true);
  expect(normalizeSettings({}).systemTitleBar).toBe(false);
  expect(normalizeSettings({ systemTitleBar: 'yes' }).systemTitleBar).toBe(false);
});

test('restoreLastTabs defaults to false and only accepts booleans', () => {
  expect(DEFAULT_SETTINGS.restoreLastTabs).toBe(false);
  expect(normalizeSettings({ restoreLastTabs: true }).restoreLastTabs).toBe(true);
  expect(normalizeSettings({}).restoreLastTabs).toBe(false);
  expect(normalizeSettings({ restoreLastTabs: 'yes' as unknown as boolean }).restoreLastTabs).toBe(false);
});
