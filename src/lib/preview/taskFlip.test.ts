import { test, expect } from 'vitest';
import { flipTaskLine } from './taskFlip';

test('flips an unchecked task to checked and back', () => {
  expect(flipTaskLine('- [ ] buy milk')).toBe('- [x] buy milk');
  expect(flipTaskLine('- [x] buy milk')).toBe('- [ ] buy milk');
});

test('flips uppercase X and ordered-list tasks, preserving the prefix', () => {
  expect(flipTaskLine('- [X] done')).toBe('- [ ] done');
  expect(flipTaskLine('1. [ ] first')).toBe('1. [x] first');
  expect(flipTaskLine('  - [ ] indented')).toBe('  - [x] indented');
});

test('returns null for lines that are not task items', () => {
  expect(flipTaskLine('plain text')).toBeNull();
  expect(flipTaskLine('- not a task')).toBeNull();
  expect(flipTaskLine('- []empty brackets')).toBeNull();
  expect(flipTaskLine('')).toBeNull();
});
