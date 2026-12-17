// Parsing for user-configurable keybindings: serialized form is lowercase
// parts joined by '+' ("ctrl+alt+space", "alt+/", "meta+e"). Kept free of
// Monaco imports so it unit-tests standalone; monacoSetup turns the parsed
// parts into a KeyMod|KeyCode number.

export interface ParsedKeybinding {
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  meta: boolean;
  // A single key: one letter, one digit, 'space', 'tab', 'enter', or one of
  // the punctuation keys below. Escape is reserved (cancels capture in the
  // settings dialog) and not offered as a binding.
  key: string;
}

const MODS = new Set(['ctrl', 'alt', 'shift', 'meta']);
// meta aliases: macOS Cmd, Windows key
const META = new Set(['meta', 'cmd', 'win']);
const WORD_KEYS = new Set(['space', 'tab', 'enter']);
const PUNCT_KEYS = new Set(['/', '.', ',', ';', "'", '-', '=', '[', ']', '\\', '`']);

export function parseKeybinding(s: string): ParsedKeybinding | null {
  const parts = s
    .trim()
    .toLowerCase()
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;

  const out: ParsedKeybinding = { ctrl: false, alt: false, shift: false, meta: false, key: '' };
  for (const p of parts) {
    if (p === 'ctrl') {
      if (out.ctrl) return null;
      out.ctrl = true;
    } else if (META.has(p)) {
      if (out.meta) return null;
      out.meta = true;
    } else if (p === 'alt') {
      if (out.alt) return null;
      out.alt = true;
    } else if (p === 'shift') {
      if (out.shift) return null;
      out.shift = true;
    } else if (out.key) {
      return null; // two non-modifier parts
    } else if (/^[a-z]$/.test(p) || /^[0-9]$/.test(p) || WORD_KEYS.has(p) || PUNCT_KEYS.has(p)) {
      out.key = p;
    } else {
      return null;
    }
  }
  return out.key ? out : null;
}

export function formatKeybinding(k: ParsedKeybinding): string {
  const mods = [
    k.ctrl && 'Ctrl',
    k.alt && 'Alt',
    k.shift && 'Shift',
    k.meta && 'Cmd',
  ].filter(Boolean) as string[];
  const key =
    k.key === 'space' ? 'Space' : k.key === 'tab' ? 'Tab' : k.key === 'enter' ? 'Enter' : k.key;
  return [...mods, key].join('+');
}
