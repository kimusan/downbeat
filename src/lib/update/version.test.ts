import { test, expect } from 'vitest';
import { isNewerVersion } from './version';

test('isNewerVersion compares numerically, not lexicographically', () => {
  expect(isNewerVersion('0.1.0', '0.1.1')).toBe(true);
  expect(isNewerVersion('0.1.1', '0.1.1')).toBe(false);
  expect(isNewerVersion('0.1.1', '0.10.0')).toBe(true); // 10 > 1, not '10' < '1' < '9'
  expect(isNewerVersion('0.1.1', '0.2.0')).toBe(true);
  expect(isNewerVersion('0.2.0', '0.1.9')).toBe(false);
  expect(isNewerVersion('1.0.0', '0.9.9')).toBe(false);
});

test('isNewerVersion tolerates a leading v and rejects junk', () => {
  expect(isNewerVersion('0.1.1', 'v0.1.2')).toBe(true);
  expect(isNewerVersion('0.1.1', 'v0.1.1')).toBe(false);
  expect(isNewerVersion('0.1.1', '')).toBe(false);
  expect(isNewerVersion('0.1.1', 'latest')).toBe(false);
});

test('isNewerVersion handles a longer new version', () => {
  expect(isNewerVersion('0.1', '0.1.1')).toBe(true);
  expect(isNewerVersion('0.1.1', '0.1')).toBe(false);
});
