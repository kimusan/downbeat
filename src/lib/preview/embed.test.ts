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
