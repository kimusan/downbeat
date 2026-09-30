import { WebviewWindow } from '@tauri-apps/api/webviewWindow';

let counter = 0;

export async function openWindowWithFiles(paths: string[]): Promise<void> {
  counter += 1;
  const label = `win-${Date.now().toString(36)}-${counter}`;
  const query = `?win=${encodeURIComponent(label)}&files=${encodeURIComponent(paths.join(','))}`;
  const base = location.origin + location.pathname;
  const win = new WebviewWindow(label, {
    url: `${base}${query}`,
    title: 'Downbeat',
    width: 1024,
    height: 768,
    x: 60 * counter,
    y: 60 * counter,
  });
  await win.once('tauri://created', () => {});
  void win.once('tauri://error', () => {});
}
