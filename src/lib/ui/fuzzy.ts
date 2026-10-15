// Fuzzy subsequence matching for the quick-open / palette overlays.
//
// fuzzyScore: 0 when `query` is not a case-insensitive subsequence of
// `target`. Otherwise a positive score that rewards matches that start
// earlier, stay closer together, run in consecutive characters, and land
// at the start of a word (file paths are full of separators, so a match
// beginning right after one ranks above the same letters mid-word).

export function fuzzyScore(query: string, target: string): number {
  const q = query.toLowerCase();
  const t = target.toLowerCase();
  if (q.length === 0) return 0;
  if (q.length > t.length) return 0;

  let score = 0;
  let ti = 0;
  let streak = 0;
  let gap = 0;
  for (let qi = 0; qi < q.length; qi++) {
    const from = Math.min(ti, t.length - 1);
    const found = t.indexOf(q[qi], from);
    if (found < 0) return 0;
    if (qi === 0) {
      // Earlier start is better; word starts get a small bonus.
      score += Math.max(1, 10 - found);
      if (found === 0 || /[^a-z0-9]/.test(t[found - 1])) score += 3;
    } else {
      gap = found - (ti - 1) - 1; // characters between this and the previous match
      if (gap === 0) {
        streak += 1;
        score += 5 + streak; // consecutive runs
      } else {
        streak = 0;
        score += Math.max(0, 3 - gap);
      }
    }
    ti = found + 1;
  }
  return score;
}

// Keep items with a positive score, best first. An empty query returns all
// items in their original order (the quick-open list before any text).
export function filterByFuzzy<T>(query: string, items: T[], label: (i: T) => string): T[] {
  if (query.trim() === '') return [...items];
  const scored = items
    .map((item, index) => ({ item, index, score: fuzzyScore(query, label(item)) }))
    .filter((s) => s.score > 0);
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.map((s) => s.item);
}
