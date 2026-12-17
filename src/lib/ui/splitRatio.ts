// The split divider maps a pointer position to the editor pane's share of the
// container. Both panes stay usable, so the share is bounded; junk from a
// hand-edited session file falls back to the default split.

export const DEFAULT_RATIO = 0.5;
export const MIN_RATIO = 0.15;
export const MAX_RATIO = 0.85;

export function clampRatio(ratio: number): number {
  if (!Number.isFinite(ratio)) return DEFAULT_RATIO;
  return Math.min(MAX_RATIO, Math.max(MIN_RATIO, ratio));
}
