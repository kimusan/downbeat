import { isNewerVersion } from './version';
import { check as pluginCheck } from '@tauri-apps/plugin-updater';
import { invoke } from '@tauri-apps/api/core';

export interface UpdateInfo {
  version: string;
  url: string;
  // Present when the running install supports in-place updates (NSIS/MSI on
  // Windows, AppImage on Linux). Absent for deb/rpm and portable users, who
  // get a download link instead.
  install?: () => Promise<void>;
}

const LATEST_API = 'https://api.github.com/repos/kimusan/downbeat/releases/latest';
const RELEASES_PAGE = 'https://github.com/kimusan/downbeat/releases/latest';

// Install kinds that can replace themselves in place via the updater plugin.
// The plugin cannot know how the app was installed; on a portable exe it
// would download and run an installer, so those never take the plugin path.
const SELF_UPDATING = new Set(['windows-installed', 'linux-appimage']);

interface ReleaseAsset {
  name: string;
  browser_download_url: string;
}

// Portable users should land on the new portable zip, not on the release
// page where the installers sit at the top; everyone else gets the page.
export function pickUpdateUrl(kind: string, htmlUrl: string, assets: ReleaseAsset[]): string {
  if (kind === 'windows-portable') {
    const zip = assets.find((a) => a.name.endsWith('_x64_portable.zip'));
    if (zip) return zip.browser_download_url;
  }
  return htmlUrl;
}

// Ask how this copy is installed (Rust classifies the executable's path),
// then try the updater plugin only where an in-place update is possible.
// Everything else, plus any plugin failure, falls through to the plain
// GitHub check, which is silent on every failure.
export async function checkForUpdate(currentVersion: string): Promise<UpdateInfo | null> {
  const kind = await invoke<string>('install_kind').catch(() => 'unknown');

  if (SELF_UPDATING.has(kind)) {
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
  }

  try {
    const res = await fetch(LATEST_API, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      tag_name?: unknown;
      html_url?: unknown;
      assets?: unknown;
    };
    const tag = typeof data.tag_name === 'string' ? data.tag_name.replace(/^v/, '') : '';
    if (!isNewerVersion(currentVersion, tag)) return null;
    const assets: ReleaseAsset[] = Array.isArray(data.assets)
      ? (data.assets as ReleaseAsset[])
      : [];
    const htmlUrl = typeof data.html_url === 'string' ? data.html_url : RELEASES_PAGE;
    return { version: tag, url: pickUpdateUrl(kind, htmlUrl, assets) };
  } catch {
    return null;
  }
}
