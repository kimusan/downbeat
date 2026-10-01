import { invoke } from '@tauri-apps/api/core';
import { open, save } from '@tauri-apps/plugin-dialog';

export async function readFile(path: string): Promise<string> {
  return invoke<string>('read_file', { path });
}

export async function writeFile(path: string, content: string): Promise<void> {
  await invoke('write_file', { path, content });
}

export async function writeImage(path: string, data: Uint8Array): Promise<void> {
  await invoke('write_file_bytes', { path, data: Array.from(data) });
}

const MD_FILTER = [{ name: 'Markdown', extensions: ['md', 'markdown'] }];

export async function pickFileToOpen(): Promise<string | null> {
  const result = await open({ multiple: false, filters: MD_FILTER });
  return typeof result === 'string' ? result : null;
}

export async function pickSavePath(defaultName = 'untitled.md'): Promise<string | null> {
  const result = await save({ defaultPath: defaultName, filters: MD_FILTER });
  return typeof result === 'string' ? result : null;
}
