import { test, expect } from 'vitest';
import { clampRatio } from './splitRatio';

test('clampRatio keeps sane values unchanged', () => {
  expect(clampRatio(0.5)).toBe(0.5);
  expect(clampRatio(0.2)).toBe(0.2);
  expect(clampRatio(0.8)).toBe(0.8);
});

test('clampRatio bounds out-of-range values', () => {
  expect(clampRatio(0)).toBe(0.15);
  expect(clampRatio(1)).toBe(0.85);
  expect(clampRatio(-0.3)).toBe(0.15);
  expect(clampRatio(1.7)).toBe(0.85);
  expect(clampRatio(0.01)).toBe(0.15);
  expect(clampRatio(0.99)).toBe(0.85);
});

test('clampRatio falls back to the default on junk', () => {
  expect(clampRatio(NaN)).toBe(0.5);
  expect(clampRatio(Infinity)).toBe(0.5);
  expect(clampRatio(-Infinity)).toBe(0.5);
});
