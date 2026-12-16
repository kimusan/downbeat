import { getCurrentWindow } from '@tauri-apps/api/window';
import { emit, listen } from '@tauri-apps/api/event';

export const TITLEBAR_MODE_EVENT = 'db-titlebar-mode';

// Decoration mode for THIS window. The config default is decorations:false;
// this is only called with true when the user opts into the system title bar.
export async function applyTitleBarMode(systemTitleBar: boolean): Promise<void> {
  await getCurrentWindow().setDecorations(systemTitleBar);
}

// Tell every window (including this one) that the mode changed.
export async function broadcastTitleBarMode(systemTitleBar: boolean): Promise<void> {
  await emit(TITLEBAR_MODE_EVENT, { systemTitleBar });
}

export function onTitleBarModeChange(cb: (systemTitleBar: boolean) => void): Promise<() => void> {
  return listen<{ systemTitleBar: boolean }>(TITLEBAR_MODE_EVENT, (e) => {
    cb(e.payload.systemTitleBar);
  });
}
