use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{State, WebviewUrl, WebviewWindowBuilder};

struct AppState {
    db: Mutex<Connection>,
    db_path: String,
    filings_dir: PathBuf,
    webview2_dir: PathBuf,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct PortableInfo {
    db_path: String,
    filings_dir: String,
    webview2_dir: String,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct WatchlistEntry {
    symbol: String,
    label: String,
    category: String,
    added_at: String,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct StoredFilingParagraph {
    id: String,
    symbol: String,
    doc_label: String,
    paragraph_num: i64,
    citation_tag: String,
    speaker: String,
    section_title: String,
    content: String,
}

/// Resolves all portable directories strictly relative to the running executable's directory
/// (NEVER `%APPDATA%` or `AppData\Local`), guaranteeing 100% USB / folder portability.
fn resolve_portable_dirs() -> (PathBuf, PathBuf, PathBuf, PathBuf) {
    let exe_dir = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_path_buf()))
        .unwrap_or_else(|| std::env::current_dir().unwrap_or_else(|_| PathBuf::from(".")));

    let data_dir = exe_dir.join("data");
    let filings_dir = data_dir.join("filings");
    let webview2_dir = data_dir.join("webview2");
    let db_path = data_dir.join("forecaster.db");

    let _ = fs::create_dir_all(&data_dir);
    let _ = fs::create_dir_all(&filings_dir);
    let _ = fs::create_dir_all(&webview2_dir);

    (data_dir, db_path, filings_dir, webview2_dir)
}

fn init_sqlite(db_path: &PathBuf) -> Result<Connection, String> {
    let conn = Connection::open(db_path).map_err(|e| format!("Failed to open SQLite: {e}"))?;
    conn.execute_batch(
        "
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS watchlist (
            symbol TEXT PRIMARY KEY,
            label TEXT NOT NULL,
            category TEXT NOT NULL DEFAULT 'stocks',
            added_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS notes (
            symbol TEXT PRIMARY KEY,
            content TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS kv_store (
            key TEXT PRIMARY KEY,
            value_json TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS filings (
            id TEXT PRIMARY KEY,
            symbol TEXT NOT NULL,
            doc_label TEXT NOT NULL,
            paragraph_num INTEGER NOT NULL,
            citation_tag TEXT NOT NULL,
            speaker TEXT NOT NULL,
            section_title TEXT NOT NULL,
            content TEXT NOT NULL
        );
        CREATE VIRTUAL TABLE IF NOT EXISTS filings_fts USING fts5(
            id UNINDEXED,
            symbol UNINDEXED,
            section_title,
            content
        );
        ",
    )
    .map_err(|e| format!("Failed to create SQLite schema: {e}"))?;

    // Seed default portable watchlist on first boot
    let count: i64 = conn
        .query_row("SELECT COUNT(*) FROM watchlist", [], |row| row.get(0))
        .unwrap_or(0);
    if count == 0 {
        let defaults = [
            ("NASDAQ:AAPL", "Apple Inc.", "stocks"),
            ("NASDAQ:NVDA", "NVIDIA Corp.", "stocks"),
            ("NASDAQ:GOOGL", "Alphabet Inc.", "stocks"),
            ("FOREXCOM:SPXUSD", "S&P 500 Index", "indices"),
            ("TVC:US10Y", "US 10-Year Treasury Yield", "bonds"),
            ("FX:EURUSD", "Euro / US Dollar", "forex"),
            ("BINANCE:BTCUSDT", "Bitcoin / Tether", "crypto"),
            ("COMEX:GC1!", "Gold Futures (COMEX)", "futures"),
        ];
        for (idx, (sym, label, cat)) in defaults.iter().enumerate() {
            let _ = conn.execute(
                "INSERT OR IGNORE INTO watchlist (symbol, label, category, added_at) VALUES (?1, ?2, ?3, ?4)",
                params![sym, label, cat, format!("2026-12-01T00:00:0{idx}Z")],
            );
        }
    }

    Ok(conn)
}

#[tauri::command]
fn db_init_info(state: State<'_, AppState>) -> PortableInfo {
    PortableInfo {
        db_path: state.db_path.clone(),
        filings_dir: state.filings_dir.to_string_lossy().replace('\\', "/"),
        webview2_dir: state.webview2_dir.to_string_lossy().replace('\\', "/"),
    }
}

#[tauri::command]
fn db_get_watchlist(state: State<'_, AppState>) -> Result<Vec<WatchlistEntry>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT symbol, label, category, added_at FROM watchlist ORDER BY added_at ASC")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(WatchlistEntry {
                symbol: row.get(0)?,
                label: row.get(1)?,
                category: row.get(2)?,
                added_at: row.get(3)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    for r in rows.flatten() {
        out.push(r);
    }
    Ok(out)
}

#[tauri::command]
fn db_toggle_watchlist(
    state: State<'_, AppState>,
    symbol: String,
    label: String,
    category: String,
) -> Result<Vec<WatchlistEntry>, String> {
    {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        let exists: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM watchlist WHERE symbol = ?1",
                params![symbol],
                |r| r.get(0),
            )
            .unwrap_or(0);
        if exists > 0 {
            conn.execute("DELETE FROM watchlist WHERE symbol = ?1", params![symbol])
                .map_err(|e| e.to_string())?;
        } else {
            let ts = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_secs().to_string())
                .unwrap_or_else(|_| "0".to_string());
            conn.execute(
                "INSERT OR REPLACE INTO watchlist (symbol, label, category, added_at) VALUES (?1, ?2, ?3, ?4)",
                params![symbol, label, category, ts],
            )
            .map_err(|e| e.to_string())?;
        }
    }
    db_get_watchlist(state)
}

#[tauri::command]
fn db_get_note(state: State<'_, AppState>, symbol: String) -> Result<String, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let res: Result<String, _> = conn.query_row(
        "SELECT content FROM notes WHERE symbol = ?1",
        params![symbol],
        |row| row.get(0),
    );
    Ok(res.unwrap_or_default())
}

#[tauri::command]
fn db_save_note(state: State<'_, AppState>, symbol: String, content: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT OR REPLACE INTO notes (symbol, content, updated_at) VALUES (?1, ?2, datetime('now'))",
        params![symbol, content],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn db_get_kv(state: State<'_, AppState>, key: String) -> Result<Option<String>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let res: Result<String, _> = conn.query_row(
        "SELECT value_json FROM kv_store WHERE key = ?1",
        params![key],
        |row| row.get(0),
    );
    Ok(res.ok())
}

#[tauri::command]
fn db_set_kv(state: State<'_, AppState>, key: String, value_json: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT OR REPLACE INTO kv_store (key, value_json, updated_at) VALUES (?1, ?2, datetime('now'))",
        params![key, value_json],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn db_get_filings(
    state: State<'_, AppState>,
    symbol: String,
) -> Result<Vec<StoredFilingParagraph>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, symbol, doc_label, paragraph_num, citation_tag, speaker, section_title, content
             FROM filings WHERE symbol = ?1 ORDER BY doc_label ASC, paragraph_num ASC",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![symbol], |row| {
            Ok(StoredFilingParagraph {
                id: row.get(0)?,
                symbol: row.get(1)?,
                doc_label: row.get(2)?,
                paragraph_num: row.get(3)?,
                citation_tag: row.get(4)?,
                speaker: row.get(5)?,
                section_title: row.get(6)?,
                content: row.get(7)?,
            })
        })
        .map_err(|e| e.to_string())?;
    Ok(rows.flatten().collect())
}

#[tauri::command]
fn db_import_filing(
    state: State<'_, AppState>,
    symbol: String,
    file_name: String,
    raw_text: String,
    paragraphs: Vec<StoredFilingParagraph>,
) -> Result<(), String> {
    // Persist raw filing copy inside `<exe_dir>/data/filings/`
    let safe_name: String = file_name
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '_' { c } else { '_' })
        .collect();
    let target_file = state
        .filings_dir
        .join(format!("{}_{}", symbol.replace(':', "_"), safe_name));
    let _ = fs::write(target_file, raw_text.as_bytes());

    let conn = state.db.lock().map_err(|e| e.to_string())?;
    for p in paragraphs {
        let _ = conn.execute("DELETE FROM filings_fts WHERE id = ?1", params![p.id]);
        conn.execute(
            "INSERT OR REPLACE INTO filings (id, symbol, doc_label, paragraph_num, citation_tag, speaker, section_title, content)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            params![
                p.id,
                p.symbol,
                p.doc_label,
                p.paragraph_num,
                p.citation_tag,
                p.speaker,
                p.section_title,
                p.content
            ],
        )
        .map_err(|e| e.to_string())?;
        let _ = conn.execute(
            "INSERT INTO filings_fts (id, symbol, section_title, content) VALUES (?1, ?2, ?3, ?4)",
            params![p.id, p.symbol, p.section_title, p.content],
        );
    }
    Ok(())
}

#[tauri::command]
fn db_search_filings_fts(
    state: State<'_, AppState>,
    symbol: String,
    query: String,
) -> Result<Vec<StoredFilingParagraph>, String> {
    let tokens: Vec<String> = query
        .split(|c: char| !c.is_alphanumeric())
        .filter(|t| t.len() >= 3)
        .map(|t| format!("\"{}\"", t))
        .collect();
    if tokens.is_empty() {
        return Ok(Vec::new());
    }
    let fts_expr = tokens.join(" OR ");
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT f.id, f.symbol, f.doc_label, f.paragraph_num, f.citation_tag, f.speaker, f.section_title, f.content
             FROM filings_fts ft
             JOIN filings f ON f.id = ft.id
             WHERE f.symbol = ?1 AND filings_fts MATCH ?2
             LIMIT 6",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![symbol, fts_expr], |row| {
            Ok(StoredFilingParagraph {
                id: row.get(0)?,
                symbol: row.get(1)?,
                doc_label: row.get(2)?,
                paragraph_num: row.get(3)?,
                citation_tag: row.get(4)?,
                speaker: row.get(5)?,
                section_title: row.get(6)?,
                content: row.get(7)?,
            })
        })
        .map_err(|e| e.to_string())?;
    Ok(rows.flatten().collect())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let (_data_dir, db_path, filings_dir, webview2_dir) = resolve_portable_dirs();

    // Force WebView2 user data folder into `<exe_dir>/data/webview2` (zero %APPDATA% usage!)
    std::env::set_var("WEBVIEW2_USER_DATA_FOLDER", &webview2_dir);

    let conn = init_sqlite(&db_path).expect("failed to initialize portable SQLite database");
    let state = AppState {
        db: Mutex::new(conn),
        db_path: db_path.to_string_lossy().replace('\\', "/"),
        filings_dir,
        webview2_dir: webview2_dir.clone(),
    };

    tauri::Builder::default()
        .manage(state)
        .setup(move |app| {
            let mut builder = WebviewWindowBuilder::new(
                app,
                "main",
                WebviewUrl::App("index.html".into()),
            )
            .title("Forecaster Terminal")
            .inner_size(1440.0, 900.0)
            .min_inner_size(1024.0, 680.0)
            .resizable(true)
            .center();

            #[cfg(target_os = "windows")]
            {
                builder = builder.data_directory(webview2_dir.clone());
            }

            let _window = builder.build()?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            db_init_info,
            db_get_watchlist,
            db_toggle_watchlist,
            db_get_note,
            db_save_note,
            db_get_kv,
            db_set_kv,
            db_get_filings,
            db_import_filing,
            db_search_filings_fts,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Forecaster Terminal");
}
