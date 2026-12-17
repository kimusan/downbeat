use std::collections::HashMap;
use std::path::Path;
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, State};
use notify::{Config, Event, RecommendedWatcher, RecursiveMode, Watcher};

// A watcher handle boxed so it can live in a type-erased registry keyed by id.
type LiveWatcher = Box<dyn std::any::Any + Send>;

struct WatcherState {
    paths: Mutex<HashMap<String, usize>>,
    live: Mutex<HashMap<usize, LiveWatcher>>,
    counter: Mutex<usize>,
}

impl Default for WatcherState {
    fn default() -> Self {
        Self {
            paths: Mutex::new(HashMap::new()),
            live: Mutex::new(HashMap::new()),
            counter: Mutex::new(0),
        }
    }
}

#[tauri::command]
fn read_file(path: String) -> Result<String, String> {
    std::fs::read_to_string(&path).map_err(|e| format!("{path}: {e}"))
}

#[tauri::command]
fn write_file(path: String, content: String) -> Result<(), String> {
    std::fs::write(&path, content).map_err(|e| format!("{path}: {e}"))
}

#[tauri::command]
fn write_file_bytes(path: String, data: Vec<u8>) -> Result<(), String> {
    std::fs::write(&path, data).map_err(|e| format!("{path}: {e}"))
}

#[tauri::command]
fn watch_file(app: AppHandle, state: State<WatcherState>, path: String) -> Result<(), String> {
    if state.paths.lock().unwrap().contains_key(&path) {
        return Ok(());
    }
    let app2 = app.clone();
    let path2 = path.clone();
    let mut watcher = RecommendedWatcher::new(
        move |res: Result<Event, notify::Error>| {
            if let Ok(ev) = res {
                for p in &ev.paths {
                    if p.to_string_lossy() == path2 {
                        // Broadcast to all webviews; each window ignores paths
                        // it does not have open.
                        let _ = app2.emit("file-changed", serde_json::json!({ "path": path2 }));
                    }
                }
            }
        },
        Config::default(),
    )
    .map_err(|e| e.to_string())?;
    watcher
        .watch(Path::new(&path), RecursiveMode::NonRecursive)
        .map_err(|e| e.to_string())?;
    let id = {
        let mut c = state.counter.lock().unwrap();
        let id = *c;
        *c += 1;
        id
    };
    state.paths.lock().unwrap().insert(path.clone(), id);
    state.live.lock().unwrap().insert(id, Box::new(watcher));
    Ok(())
}

#[tauri::command]
fn unwatch_file(state: State<WatcherState>, path: String) -> Result<(), String> {
    if let Some(id) = state.paths.lock().unwrap().remove(&path) {
        // Dropping the boxed watcher stops it.
        state.live.lock().unwrap().remove(&id);
    }
    Ok(())
}

// Percent-encodes everything but unreserved characters, so arbitrary paths
// (spaces, commas, non-ASCII) survive a trip through a URL query string.
// The frontend reads them back with URLSearchParams, which decodes this.
fn percent_encode(s: &str) -> String {
    let mut out = String::new();
    for &b in s.as_bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char)
            }
            _ => out.push_str(&format!("%{b:02X}")),
        }
    }
    out
}

// Classifies how this copy is installed from its executable path, so the
// update check can pick the right route: in-place where the platform allows
// (Windows installers, AppImage), download link otherwise. Path-shape based
// rather than cfg-gated, so it is unit-testable on any host.
fn classify_exe(path: &str) -> &'static str {
    let p = path.to_ascii_lowercase();
    if p.starts_with("/tmp/.mount_") {
        "linux-appimage"
    } else if p.starts_with("/usr/") {
        "linux-package"
    } else if p.contains("\\program files") || p.contains("\\appdata\\local\\programs\\") {
        "windows-installed"
    } else if p.contains('\\') {
        "windows-portable"
    } else {
        "other"
    }
}

#[tauri::command]
fn install_kind() -> String {
    std::env::current_exe()
        .map(|p| classify_exe(&p.to_string_lossy()).to_string())
        .unwrap_or_else(|_| "unknown".into())
}

#[cfg(test)]
mod tests {
    use super::classify_exe;

    #[test]
    fn classifies_windows_installs() {
        assert_eq!(
            classify_exe("C:\\Program Files\\Downbeat\\Downbeat.exe"),
            "windows-installed"
        );
        assert_eq!(
            classify_exe("C:\\Program Files (x86)\\Downbeat\\Downbeat.exe"),
            "windows-installed"
        );
        assert_eq!(
            classify_exe("C:\\Users\\kim\\AppData\\Local\\Programs\\Downbeat\\Downbeat.exe"),
            "windows-installed"
        );
    }

    #[test]
    fn classifies_windows_portable() {
        assert_eq!(
            classify_exe("C:\\Users\\kim\\Downloads\\Downbeat_v0.1.3_x64_portable\\Downbeat_v0.1.3_x64_portable.exe"),
            "windows-portable"
        );
        assert_eq!(classify_exe("D:\\tools\\downbeat\\app.exe"), "windows-portable");
    }

    #[test]
    fn classifies_linux() {
        assert_eq!(
            classify_exe("/tmp/.mount_Downbe1234/usr/bin/downbeat"),
            "linux-appimage"
        );
        assert_eq!(classify_exe("/usr/bin/downbeat"), "linux-package");
        assert_eq!(
            classify_exe("/home/kim/Projects/downbeat/src-tauri/target/debug/app"),
            "other"
        );
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(WatcherState::default())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            // Files passed on the command line (e.g. "Open with Downbeat" on
            // Windows): redirect the main window to its own URL with a
            // ?files= query before the frontend reads it, so startup opens
            // exactly these files instead of restoring the last session.
            // --no-default-features is filtered because tauri dev passes it
            // on some platforms and it is not a file.
            let files: Vec<String> = std::env::args().skip(1).filter(|a| a != "--no-default-features").collect();
            if !files.is_empty() {
                if let Some(win) = app.get_webview_window("main") {
                    if let Ok(mut url) = win.url() {
                        let encoded = files.iter().map(|f| percent_encode(f)).collect::<Vec<_>>().join(",");
                        url.set_query(Some(&format!("files={encoded}")));
                        if let Err(e) = win.navigate(url) {
                            eprintln!("failed to open command-line files: {e}");
                        }
                    }
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![read_file, write_file, write_file_bytes, watch_file, unwatch_file, install_kind])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
