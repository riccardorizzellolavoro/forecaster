use std::fs;
use std::path::PathBuf;

/// Resolves the portable `./data` folder strictly adjacent to the running executable
/// so the entire app folder can be copied to a USB drive or moved anywhere cleanly.
fn resolve_portable_data_dir() -> PathBuf {
    let base_dir = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|dir| dir.to_path_buf()))
        .unwrap_or_else(|| std::env::current_dir().unwrap_or_else(|_| PathBuf::from(".")));

    let data_dir = base_dir.join("data");
    let _ = fs::create_dir_all(&data_dir);
    data_dir
}

#[tauri::command]
fn get_portable_db_url() -> String {
    let db_path = resolve_portable_data_dir().join("forecaster.db");
    format!("sqlite:{}", db_path.to_string_lossy().replace('\\', "/"))
}

#[tauri::command]
fn get_portable_data_dir() -> String {
    resolve_portable_data_dir()
        .to_string_lossy()
        .replace('\\', "/")
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Ensure ./data exists next to executable on boot
    let _ = resolve_portable_data_dir();

    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            get_portable_db_url,
            get_portable_data_dir
        ])
        .run(tauri::generate_context!())
        .expect("error while running Forecaster Terminal");
}
