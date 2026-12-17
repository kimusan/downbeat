use std::collections::HashMap;
use std::path::Path;
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, State};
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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(WatcherState::default())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .invoke_handler(tauri::generate_handler![read_file, write_file, write_file_bytes, watch_file, unwatch_file])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
