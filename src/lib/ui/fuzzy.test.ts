import { test, expect } from 'vitest';
import { fuzzyScore, filterByFuzzy } from './fuzzy';

test('fuzzyScore matches a subsequence and rejects a non-subsequence', () => {
  expect(fuzzyScore('md', 'markdown-syntax.md')).toBeGreaterThan(0);
  expect(fuzzyScore('xzz', 'markdown')).toBe(0);
});

test('filterByFuzzy returns matches and drops non-matches', () => {
  const items = ['markdown-syntax.md', 'notes.md', 'zzz.txt'];
  const out = filterByFuzzy('md', items, (s) => s).map((s) => s);
  expect(out).toContain('markdown-syntax.md');
  expect(out).toContain('notes.md');
  expect(out).not.toContain('zzz.txt');
});
