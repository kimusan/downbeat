import { isNewerVersion } from './version';

export interface UpdateInfo {
  version: string;
  url: string;
}

const LATEST_API = 'https://api.github.com/repos/kimusan/downbeat/releases/latest';
const RELEASES_PAGE = 'https://github.com/kimusan/downbeat/releases/latest';

// Ask GitHub for the newest published release. Drafts and prereleases are
// excluded by the API, so this only ever reports a real release. Any failure
// (offline, rate-limited, odd payload) resolves to null — the check is silent.
export async function checkForUpdate(currentVersion: string): Promise<UpdateInfo | null> {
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
