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
