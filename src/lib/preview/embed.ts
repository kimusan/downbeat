// Expands ![[Target]] placeholders in rendered HTML by resolving each target
// to its markdown (via the caller-supplied resolver, which returns the
// rendered HTML of the file) and splicing it inline. Depth-limited and
// cycle-guarded so a file embedding itself (or a cycle) terminates.
export async function expandEmbeds(
  html: string,
  resolve: (target: string) => Promise<string | null>,
  depth: number,
): Promise<string> {
  return expand(html, resolve, depth, new Set());
}

async function expand(
  html: string,
  resolve: (target: string) => Promise<string | null>,
  depth: number,
  chain: Set<string>,
): Promise<string> {
  const re = /<div class="embed-placeholder" data-embed="([^"]+)"><\/div>/g;
  let m: RegExpExecArray | null;
  const replacements: { index: number; end: number; value: string }[] = [];
  while ((m = re.exec(html)) !== null) {
    const target = m[1];
    const start = m.index;
    const end = m.index + m[0].length;
    let value: string;
    if (depth <= 0 || chain.has(target)) {
      value = `<div class="embed embed-depth">depth limit</div>`;
    } else {
      // Recurse into the resolved (unexpanded) HTML so nested embeds expand
      // under the same guard. `chain` is the current ancestor path, copied on
      // each descent, so a true cycle (A->B->A) is caught WITHOUT
      // false-positiving a sibling re-embed (A embeds B and C, and B also
      // embeds C: C expands in both). depth decreases so a long non-cyclic
      // chain still terminates.
      const nextChain = new Set(chain);
      nextChain.add(target);
      const resolved = await resolve(target);
      if (resolved === null) {
        value = `<div class="embed embed-not-found">embed not found: ${escapeHtml(target)}</div>`;
      } else {
        const inner = (await expand(resolved, resolve, depth - 1, nextChain)).replace(
          / data-line="\d+"/g,
          '',
        );
        // Strip the embedded file's own data-line stamps so they can't collide with the host's line numbers (scroll sync / TOC / folding).
        value = `<div class="embed">${inner}</div>`;
      }
    }
    replacements.push({ index: start, end, value });
  }
  if (replacements.length === 0) return html;
  let out = '';
  let last = 0;
  for (const r of replacements) {
    out += html.slice(last, r.index) + r.value;
    last = r.end;
  }
  out += html.slice(last);
  return out;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
