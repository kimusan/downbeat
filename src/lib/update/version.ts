// Semantic-ish version comparison for the update check. We publish plain
// `X.Y.Z` tags (no prereleases), so numeric dot-segment comparison is enough.

function parse(v: string): number[] | null {
  const s = v.trim().replace(/^v/, '');
  if (!/^\d+(\.\d+)*$/.test(s)) return null;
  return s.split('.').map(Number);
}

export function isNewerVersion(current: string, latest: string): boolean {
  const a = parse(current);
  const b = parse(latest);
  if (!a || !b) return false;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const d = (b[i] ?? 0) - (a[i] ?? 0);
    if (d !== 0) return d > 0;
  }
  return false;
}
