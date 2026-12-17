import { test, expect } from 'vitest';
import { parseKeybinding, formatKeybinding } from './keybinding';

test('parses modifier chains and keys', () => {
  expect(parseKeybinding('ctrl+space')).toEqual({ ctrl: true, alt: false, shift: false, meta: false, key: 'space' });
  expect(parseKeybinding('alt+/')).toEqual({ ctrl: false, alt: true, shift: false, meta: false, key: '/' });
  expect(parseKeybinding('ctrl+shift+k')).toEqual({ ctrl: true, alt: false, shift: true, meta: false, key: 'k' });
  expect(parseKeybinding('meta+e')).toEqual({ ctrl: false, alt: false, shift: false, meta: true, key: 'e' });
  expect(parseKeybinding('7')).toEqual({ ctrl: false, alt: false, shift: false, meta: false, key: '7' });
});

test('treats cmd and win as meta, ignores case and spacing', () => {
  expect(parseKeybinding('Cmd+Space')?.meta).toBe(true);
  expect(parseKeybinding('win + space')?.meta).toBe(true);
  expect(parseKeybinding(' CTRL + SPACE ')?.ctrl).toBe(true);
});

test('rejects junk', () => {
  expect(parseKeybinding('')).toBeNull();
  expect(parseKeybinding('ctrl')).toBeNull();          // lone modifier
  expect(parseKeybinding('ctrl+')).toBeNull();          // missing key
  expect(parseKeybinding('ctrl+ctrl+k')).toBeNull();    // repeated modifier
  expect(parseKeybinding('ctrl+nonsense')).toBeNull();  // unknown key
  expect(parseKeybinding('escape+q')).toBeNull();       // escape is reserved for capture cancel
});

test('formats back to canonical display form', () => {
  expect(formatKeybinding(parseKeybinding('ctrl+alt+space')!)).toBe('Ctrl+Alt+Space');
  expect(formatKeybinding(parseKeybinding('alt+/')!)).toBe('Alt+/');
  expect(formatKeybinding(parseKeybinding('shift+9')!)).toBe('Shift+9');
});

test('canonical serializes to the same binding', () => {
  for (const s of ['ctrl+space', 'Alt+/', 'CTRL+SHIFT+K', 'meta+`']) {
    const p = parseKeybinding(s)!;
    expect(parseKeybinding(formatKeybinding(p).toLowerCase())).toEqual(p);
  }
});
