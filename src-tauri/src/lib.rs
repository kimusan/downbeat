use std::collections::HashMap;
use std::path::Path;
use std::sync::{Mutex, OnceLock};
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

// Files passed on the command line (e.g. "Open with Downbeat" on Windows).
// --no-default-features is filtered because tauri dev passes it on some
// platforms and it is not a file.
// The frontend fetches them via the startup_files command at boot instead of
// the main window being re-navigated with a query: on Windows, navigating the
// webview from setup() (before WebView2 finished its initial load) breaks the
// page load entirely, and the window is never shown.
static STARTUP_FILES: OnceLock<Mutex<Vec<String>>> = OnceLock::new();

#[tauri::command]
fn startup_files() -> Vec<String> {
    match STARTUP_FILES.get() {
        Some(files) => std::mem::take(&mut *files.lock().unwrap()),
        None => Vec::new(),
    }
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

// Files passed on the command line (e.g. "Open with Downbeat" on Windows).
// --no-default-features is filtered because tauri dev passes it on some
// platforms and it is not a file.
fn collect_startup_files<I: Iterator<Item = String>>(args: I) -> Vec<String> {
    args.filter(|a| a != "--no-default-features").collect()
}

#[cfg(test)]
mod tests {
    use super::{classify_exe, collect_startup_files};

    #[test]
    fn startup_files_keep_paths_and_drop_dev_flags() {
        let args = vec![
            "target/debug/app".to_string(),
            "--no-default-features".to_string(),
            "C:\\Users\\kim\\Notes\\todo.md".to_string(),
            "/home/kim/notes with spaces.md".to_string(),
        ];
        assert_eq!(
            collect_startup_files(args.into_iter().skip(1)),
            vec![
                "C:\\Users\\kim\\Notes\\todo.md".to_string(),
                "/home/kim/notes with spaces.md".to_string(),
            ]
        );
    }

    #[test]
    fn startup_files_empty_without_arguments() {
        assert_eq!(collect_startup_files(vec!["app".to_string()].into_iter().skip(1)), Vec::<String>::new());
    }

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
        // Single instance: register first, per plugin docs. A second launch
        // (double-clicking a file with the app already running) never reaches
        // the builder; it hands its command line to this instance and exits.
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            let files = collect_startup_files(argv.into_iter().skip(1));
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.show();
                let _ = win.set_focus();
                if !files.is_empty() {
                    let _ = app.emit_to(
                        tauri::EventTarget::labeled("main"),
                        "db-open-files",
                        files,
                    );
                }
            }
        }))
        .manage(WatcherState::default())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|_app| {
            // Files passed on the command line (e.g. "Open with Downbeat" on
            // Windows) are stashed here; the frontend fetches them via the
            // startup_files command at boot. No webview navigation: on
            // Windows, navigating from setup() breaks the initial page load.
            let files = collect_startup_files(std::env::args().skip(1));
            if !files.is_empty() {
                let _ = STARTUP_FILES.set(Mutex::new(files));
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![read_file, write_file, write_file_bytes, watch_file, unwatch_file, install_kind, startup_files])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
