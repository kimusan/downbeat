import { isNewerVersion } from './version';
import { check as pluginCheck } from '@tauri-apps/plugin-updater';

export interface UpdateInfo {
  version: string;
  url: string;
  // Present when the running install supports in-place updates (NSIS/MSI on
  // Windows, AppImage on Linux). Absent for deb/rpm/portable users, who get
  // the browser fallback.
  install?: () => Promise<void>;
}

const LATEST_API = 'https://api.github.com/repos/kimusan/downbeat/releases/latest';
const RELEASES_PAGE = 'https://github.com/kimusan/downbeat/releases/latest';

// Ask the updater plugin first: on packaged installs (windows setup/msi,
// AppImage) it verifies a signed manifest and can install in place. In dev
// builds, or on packages the updater cannot replace (deb/rpm, portable exe),
// it throws or reports nothing — fall through to the plain GitHub check.
export async function checkForUpdate(currentVersion: string): Promise<UpdateInfo | null> {
  try {
    const update = await pluginCheck();
    if (update?.available) {
      return {
        version: update.version,
        url: RELEASES_PAGE,
        install: async () => {
          await update.downloadAndInstall();
        },
      };
    }
  } catch {
    // dev build, no updater artifacts, or no endpoint yet — fall through
  }

  try {
    const res = await fetch(LATEST_API, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { tag_name?: unknown; html_url?: unknown };
    const tag = typeof data.tag_name === 'string' ? data.tag_name.replace(/^v/, '') : '';
    if (!isNewerVersion(currentVersion, tag)) return null;
    return {
      version: tag,
      url: typeof data.html_url === 'string' ? data.html_url : RELEASES_PAGE,
    };
  } catch {
    return null;
  }
}
