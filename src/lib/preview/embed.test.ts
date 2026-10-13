import { test, expect } from 'vitest';
import { expandEmbeds } from './embed';

const placeholder = (t: string) => `<div class="embed-placeholder" data-embed="${t}"></div>`;

test('expandEmbeds replaces placeholders with resolved content', async () => {
  const resolve = async (t: string) => (t === 'a' ? '<p>embedded a</p>' : null);
  const out = await expandEmbeds(placeholder('a'), resolve, 3);
  expect(out).toContain('<div class="embed">');
  expect(out).toContain('embedded a');
  expect(out).not.toContain('embed-placeholder');
});

test('expandEmbeds renders not-found for unresolved targets', async () => {
  const out = await expandEmbeds(placeholder('missing'), async () => null, 3);
  expect(out).toContain('embed-not-found');
});

test('expandEmbeds stops at the depth limit', async () => {
  const resolve = async (t: string) => placeholder(t); // infinite self-embedding
  const out = await expandEmbeds(placeholder('a'), resolve, 2);
  expect(out).toContain('embed-depth');
});

test('expandEmbeds expands a shared sibling embed in both places', async () => {
  // A embeds B and C; B also embeds C. C is a legitimate sibling re-embed,
  // not a cycle, so it must expand in BOTH places (no false embed-depth).
  // A shared add-only "seen" set (the pre-fix bug) would wrongly depth-limit
  // the top-level C after B's expansion already marked it seen.
  const resolve = async (t: string) =>
    t === 'a' ? placeholder('b') + placeholder('c')
    : t === 'b' ? placeholder('c')
    : t === 'c' ? '<p>cee</p>'
    : null;
  const out = await expandEmbeds(placeholder('a'), resolve, 3);
  expect(out.match(/cee/g)?.length).toBe(2);
  expect(out).not.toContain('embed-depth');
});

test('expandEmbeds strips the embedded file data-line stamps so they cannot collide with the host', async () => {
  // A embeds B; both are stamped the way the real pipeline would stamp them
  // (lineNumbersPlugin runs on every render, nested renders included). The
  // embedded stamps must be removed at the splice, otherwise they collide with
  // the host document's line numbers (scroll sync / TOC / folding).
  const resolve = async (t: string) =>
    t === 'a' ? `<p data-line="1">a body</p>${placeholder('b')}`
    : t === 'b' ? '<h2 data-line="2">b heading</h2>'
    : null;
  const out = await expandEmbeds(placeholder('a'), resolve, 3);
  expect(out).toContain('a body');
  expect(out).toContain('b heading');
  expect(out).toContain('<div class="embed">');
  expect(out).not.toMatch(/data-line="\d+"/);
});
