export type LineStatus = 'added' | 'changed' | null;

// Classify each current line against a baseline: 'added' for lines with no
// baseline counterpart, 'changed' for lines replacing a (positionally
// aligned) baseline line, null for untouched lines.
//
// Common prefix/suffix are trimmed first so a small edit in a large file
// never enters the O(n*m) LCS. Between two LCS matches, unmatched baseline
// and current runs are paired positionally up to the shorter run: those are
// 'changed' (a line that became something else); leftovers are 'added'.
// Moves are not detected: a moved block reads as added at the new spot.
export function lineDiff(baseline: string[], current: string[]): LineStatus[] {
  const result: LineStatus[] = new Array(current.length).fill(null);
  if (baseline.length === 0 || current.length === 0) {
    if (current.length > 0) result.fill('added');
    return result;
  }

  // Trim the common prefix and suffix.
  let lo = 0;
  while (lo < baseline.length && lo < current.length && baseline[lo] === current[lo]) lo++;
  let endB = baseline.length, endC = current.length;
  while (endB > lo && endC > lo && baseline[endB - 1] === current[endC - 1]) { endB--; endC--; }
  const midB = baseline.slice(lo, endB);
  const midC = current.slice(lo, endC);
  if (midB.length === 0) {
    for (let i = 0; i < midC.length; i++) result[lo + i] = 'added';
    return result;
  }

  const n = midB.length, m = midC.length;
  // Guard against pathological memory: a full-document rewrite (paste-over)
  // would build n*m DP cells. Above the cap, fall back to positional pairing
  // — every aligned pair is 'changed', leftovers 'added' — which is the
  // same classification a rewrite warrants anyway.
  if (n * m > 4_000_000) {
    const pairs = Math.min(n, m);
    for (let k = 0; k < pairs; k++) result[lo + k] = 'changed';
    for (let k = pairs; k < m; k++) result[lo + k] = 'added';
    return result;
  }

  // LCS over the middle region. dp[i][j] = LCS length of midB[i:], midC[j:].
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = midB[i] === midC[j]
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  // Walk the middle emitting statuses; runs of unmatched lines between
  // matches are paired positionally as edits.
  let i = 0, j = 0;
  const unmatchedB: number[] = [];
  let unmatchedCStart = -1;
  const flushRun = (cEnd: number): void => {
    if (unmatchedB.length === 0) {
      for (let k = unmatchedCStart; 0 <= k && k < cEnd; k++) result[lo + k] = 'added';
    } else if (unmatchedCStart < 0 || cEnd <= unmatchedCStart) {
      for (const b of unmatchedB) { /* baseline-only run: deletions, no marker */ }
    } else {
      const pairs = Math.min(unmatchedB.length, cEnd - unmatchedCStart);
      for (let k = 0; k < pairs; k++) result[lo + unmatchedCStart + k] = 'changed';
      for (let k = pairs; k < cEnd - unmatchedCStart; k++) result[lo + unmatchedCStart + k] = 'added';
    }
    unmatchedB.length = 0;
    unmatchedCStart = -1;
  };
  while (i < n && j < m) {
    if (midB[i] === midC[j]) {
      flushRun(j);
      i++; j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      if (unmatchedCStart < 0) unmatchedCStart = j;
      unmatchedB.push(i);
      i++;
    } else {
      if (unmatchedCStart < 0) unmatchedCStart = j;
      j++;
    }
  }
  // Walk ends with i == n: any remaining current lines [j, m) are a
  // trailing added run the loop never entered; give flushRun its start.
  if (j < m && unmatchedCStart < 0) unmatchedCStart = j;
  flushRun(m);
  return result;
}
