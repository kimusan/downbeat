import { test, expect } from 'vitest';
import { snippetsForPrefix, MD_SNIPPETS } from './markdownCompletions';

test('matches snippets by prefix, case-insensitively', () => {
  expect(snippetsForPrefix('bo').map((s) => s.label)).toContain('bold');
  expect(snippetsForPrefix('H1').map((s) => s.label)).toContain('h1');
  expect(snippetsForPrefix('code').map((s) => s.label)).toEqual(
    expect.arrayContaining(['code', 'codeblock']),
  );
  expect(snippetsForPrefix('zzz')).toEqual([]);
});

test('empty prefix returns the full palette (Ctrl+Space browsing)', () => {
  const all = snippetsForPrefix('');
  expect(all.length).toBe(MD_SNIPPETS.length);
  expect(all.length).toBeGreaterThan(10);
});

test('every snippet uses Monaco snippet syntax with a first placeholder', () => {
  for (const s of MD_SNIPPETS) {
    expect(s.insertText).toMatch(/\$\{1[:}]/);
  }
});

test('covers the syntax the preview actually renders', () => {
  const labels = MD_SNIPPETS.map((s) => s.label);
  for (const need of [
    'h1', 'h2', 'h3', 'bold', 'italic', 'strikethrough', 'code', 'codeblock',
    'link', 'image', 'quote', 'bullet', 'task', 'table', 'mermaid', 'math',
  ]) {
    expect(labels).toContain(need);
  }
});

test('results are sorted by label for a stable UI', () => {
  const labels = snippetsForPrefix('c').map((s) => s.label);
  expect(labels).toEqual([...labels].sort());
});
