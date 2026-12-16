export type ThemeId = 'light' | 'dark' | string;

export interface ThemePreset {
  id: string;
  name: string;
  monaco: string;
  vars: Record<string, string>;
}

// Values mirror src/app.css `:root` and `html[data-theme='dark']` (including
// the callout vars) so a preset applied at runtime reproduces the static CSS.
export const PRESETS: ThemePreset[] = [
  {
    id: 'light',
    name: 'Light',
    monaco: 'vs',
    vars: {
      '--border': '#d0d7de',
      '--toolbar-bg': '#FDFDFD',
      '--status-bg': '#FDFDFD',
      '--muted': '#656d76',
      '--tab-active-bg': '#dee1e6',
      '--accent': '#0969da',
      '--hover-wash': 'rgba(51,54,56,0.05)',
      '--callout-note': '#0969da',
      '--callout-note-bg': '#ddf4ff',
      '--callout-tip': '#1a7f37',
      '--callout-tip-bg': '#dafbe1',
      '--callout-important': '#8250df',
      '--callout-important-bg': '#fbefff',
      '--callout-warning': '#9a6700',
      '--callout-warning-bg': '#fff8c5',
      '--callout-caution': '#cf222e',
      '--callout-caution-bg': '#ffebe9',
    },
  },
  {
    id: 'dark',
    name: 'Dark',
    monaco: 'vs-dark',
    vars: {
      '--border': '#30363d',
      '--toolbar-bg': '#181818',
      '--status-bg': '#181818',
      '--muted': '#8b949e',
      '--tab-active-bg': '#2d2e30',
      '--accent': '#4390fc',
      '--hover-wash': 'rgba(255,255,255,0.05)',
      '--callout-note': '#79c0ff',
      '--callout-note-bg': '#0c2d6b33',
      '--callout-tip': '#56d364',
      '--callout-tip-bg': '#0f432433',
      '--callout-important': '#ab7df8',
      '--callout-important-bg': '#3c1d7133',
      '--callout-warning': '#e3b341',
      '--callout-warning-bg': '#41240f33',
      '--callout-caution': '#ff7b72',
      '--callout-caution-bg': '#67060c33',
    },
  },
];

// Defensive: vitest runs in the node environment, where window/matchMedia
// are unavailable; there the OS scheme is assumed light.
export function systemTheme(): 'light' | 'dark' {
  return typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)')?.matches
    ? 'dark'
    : 'light';
}

export function resolveTheme(id: ThemeId | 'system'): ThemePreset {
  const target = id === 'system' ? systemTheme() : id;
  return PRESETS.find((p) => p.id === target) ?? PRESETS[0];
}
