import { test, expect } from 'vitest';
import { pickUpdateUrl } from './check';

const assets = [
  { name: 'Downbeat_0.1.4_x64-setup.exe', browser_download_url: 'https://x/setup.exe' },
  { name: 'Downbeat_0.1.4_x64_en-US.msi', browser_download_url: 'https://x/msi' },
  { name: 'Downbeat_v0.1.4_x64_portable.zip', browser_download_url: 'https://x/portable.zip' },
];

test('windows-portable links straight to the portable zip', () => {
  expect(pickUpdateUrl('windows-portable', 'https://x/page', assets)).toBe('https://x/portable.zip');
});

test('other kinds get the release page', () => {
  expect(pickUpdateUrl('linux-package', 'https://x/page', assets)).toBe('https://x/page');
  expect(pickUpdateUrl('windows-installed', 'https://x/page', assets)).toBe('https://x/page');
  expect(pickUpdateUrl('linux-appimage', 'https://x/page', assets)).toBe('https://x/page');
  expect(pickUpdateUrl('unknown', 'https://x/page', assets)).toBe('https://x/page');
});

test('windows-portable falls back to the page when the zip is missing', () => {
  expect(pickUpdateUrl('windows-portable', 'https://x/page', [])).toBe('https://x/page');
});
