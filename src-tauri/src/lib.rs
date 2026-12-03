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
        CREATE TABLE IF NOT EXISTS quarterly_financials (
            symbol TEXT NOT NULL,
            quarter TEXT NOT NULL,
            revenue_m REAL NOT NULL,
            net_income_m REAL NOT NULL,
            fcf_m REAL NOT NULL,
            PRIMARY KEY (symbol, quarter)
        );
        CREATE TABLE IF NOT EXISTS calendar_events (
            id TEXT PRIMARY KEY,
            symbol TEXT NOT NULL,
            event_type TEXT NOT NULL,
            event_date TEXT NOT NULL,
            market_cap_b REAL NOT NULL,
            eps_estimate REAL,
            dividend_amount REAL,
            metadata_json TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS polymarket_odds (
            symbol TEXT PRIMARY KEY,
            question TEXT NOT NULL,
            yes_prob_pct REAL NOT NULL,
            volume_usd REAL NOT NULL,
            market_url TEXT NOT NULL,
            updated_at TEXT NOT NULL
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

    // Seed quarterly income statements (including 5 true Breakeven turnaround stocks) on first boot
    let q_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM quarterly_financials", [], |row| row.get(0))
        .unwrap_or(0);
    if q_count == 0 {
        let q_seeds: [(&str, &str, f64, f64, f64); 40] = [
            // RIVN: 6 consecutive losing quarters -> Q3 '26 profit
            ("NASDAQ:RIVN", "Q2 '25", 1158.0, -1457.0, -1040.0),
            ("NASDAQ:RIVN", "Q3 '25", 1210.0, -1100.0, -820.0),
            ("NASDAQ:RIVN", "Q4 '25", 1420.0, -743.0, -510.0),
            ("NASDAQ:RIVN", "Q1 '26", 1590.0, -490.0, -280.0),
            ("NASDAQ:RIVN", "Q2 '26", 1780.0, -210.0, -65.0),
            ("NASDAQ:RIVN", "Q3 '26", 2040.0, 142.0, 118.0),
            // SNAP: 7 consecutive losing quarters -> Q3 '26 profit
            ("NYSE:SNAP", "Q2 '25", 1237.0, -249.0, -73.0),
            ("NYSE:SNAP", "Q3 '25", 1373.0, -153.0, 42.0),
            ("NYSE:SNAP", "Q4 '25", 1557.0, -82.0, 110.0),
            ("NYSE:SNAP", "Q1 '26", 1412.0, -64.0, 88.0),
            ("NYSE:SNAP", "Q2 '26", 1528.0, -28.0, 124.0),
            ("NYSE:SNAP", "Q3 '26", 1685.0, 96.0, 198.0),
            // U: 6 consecutive losing quarters -> Q3 '26 profit
            ("NYSE:U", "Q2 '25", 449.0, -126.0, 18.0),
            ("NYSE:U", "Q3 '25", 462.0, -98.0, 32.0),
            ("NYSE:U", "Q4 '25", 495.0, -74.0, 54.0),
            ("NYSE:U", "Q1 '26", 518.0, -48.0, 62.0),
            ("NYSE:U", "Q2 '26", 542.0, -19.0, 78.0),
            ("NYSE:U", "Q3 '26", 584.0, 44.0, 105.0),
            // ROKU: 8 consecutive losing quarters -> Q3 '26 profit
            ("NASDAQ:ROKU", "Q2 '25", 968.0, -34.0, 58.0),
            ("NASDAQ:ROKU", "Q3 '25", 1062.0, -19.0, 74.0),
            ("NASDAQ:ROKU", "Q4 '25", 1215.0, -28.0, 96.0),
            ("NASDAQ:ROKU", "Q1 '26", 1094.0, -14.0, 82.0),
            ("NASDAQ:ROKU", "Q2 '26", 1188.0, -6.0, 112.0),
            ("NASDAQ:ROKU", "Q3 '26", 1296.0, 68.0, 148.0),
            // SE: 5 consecutive losing quarters -> Q3 '26 profit
            ("NYSE:SE", "Q2 '25", 3808.0, -92.0, 180.0),
            ("NYSE:SE", "Q3 '25", 4120.0, -64.0, 240.0),
            ("NYSE:SE", "Q4 '25", 4490.0, -41.0, 310.0),
            ("NYSE:SE", "Q1 '26", 4680.0, -29.0, 360.0),
            ("NYSE:SE", "Q2 '26", 4950.0, -11.0, 415.0),
            ("NYSE:SE", "Q3 '26", 5340.0, 286.0, 540.0),
            // Profitable blue-chips (non-breakeven controls)
            ("NASDAQ:AAPL", "Q2 '26", 98400.0, 27800.0, 29400.0),
            ("NASDAQ:AAPL", "Q3 '26", 104600.0, 31200.0, 32600.0),
            ("NASDAQ:NVDA", "Q2 '26", 39800.0, 22400.0, 23100.0),
            ("NASDAQ:NVDA", "Q3 '26", 44200.0, 25100.0, 26000.0),
            ("NASDAQ:MSFT", "Q2 '26", 68400.0, 24100.0, 22400.0),
            ("NASDAQ:MSFT", "Q3 '26", 71800.0, 25600.0, 23900.0),
            ("NASDAQ:GOOGL", "Q2 '26", 92400.0, 26800.0, 25200.0),
            ("NASDAQ:GOOGL", "Q3 '26", 96800.0, 28900.0, 27400.0),
            ("NASDAQ:AMZN", "Q2 '26", 168400.0, 18900.0, 22100.0),
            ("NASDAQ:AMZN", "Q3 '26", 176200.0, 21400.0, 24800.0),
        ];
        for (sym, qtr, rev, ni, fcf) in q_seeds.iter() {
            let _ = conn.execute(
                "INSERT OR IGNORE INTO quarterly_financials (symbol, quarter, revenue_m, net_income_m, fcf_m) VALUES (?1, ?2, ?3, ?4, ?5)",
                params![sym, qtr, rev, ni, fcf],
            );
        }
    }

    // Seed upcoming calendar events & Polymarket probabilities on first boot
    let cal_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM calendar_events", [], |row| row.get(0))
        .unwrap_or(0);
    if cal_count == 0 {
        let cal_seeds: [(&str, &str, &str, &str, f64, f64, f64); 10] = [
            ("earn-nvda-20261210", "NASDAQ:NVDA", "earnings", "2026-12-10", 3778.0, 1.04, 0.0),
            ("earn-aapl-20261214", "NASDAQ:AAPL", "earnings", "2026-12-14", 3747.0, 2.38, 0.0),
            ("earn-msft-20261216", "NASDAQ:MSFT", "earnings", "2026-12-16", 3441.0, 3.46, 0.0),
            ("earn-googl-20261217", "NASDAQ:GOOGL", "earnings", "2026-12-17", 2310.0, 2.28, 0.0),
            ("earn-amzn-20261218", "NASDAQ:AMZN", "earnings", "2026-12-18", 2295.0, 1.84, 0.0),
            ("earn-meta-20261221", "NASDAQ:META", "earnings", "2026-12-21", 1580.0, 6.62, 0.0),
            ("earn-jpm-20261222", "NYSE:JPM", "earnings", "2026-12-22", 674.0, 4.58, 0.0),
            ("earn-amd-20261223", "NASDAQ:AMD", "earnings", "2026-12-23", 231.0, 1.48, 0.0),
            ("div-aapl-20261211", "NASDAQ:AAPL", "dividend", "2026-12-11", 3747.0, 0.0, 0.26),
            ("div-jpm-20261215", "NYSE:JPM", "dividend", "2026-12-15", 674.0, 0.0, 1.30),
        ];
        for (id, sym, etype, edate, mcap, eps, div_amt) in cal_seeds.iter() {
            let _ = conn.execute(
                "INSERT OR IGNORE INTO calendar_events (id, symbol, event_type, event_date, market_cap_b, eps_estimate, dividend_amount, metadata_json) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, '{}')",
                params![id, sym, etype, edate, mcap, eps, div_amt],
            );
        }
    }

    let poly_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM polymarket_odds", [], |row| row.get(0))
        .unwrap_or(0);
    if poly_count == 0 {
        let poly_seeds: [(&str, &str, f64, f64, &str); 6] = [
            ("NASDAQ:AAPL", "Will Apple (AAPL) beat Q4 2026 consensus EPS?", 74.0, 1840000.0, "https://polymarket.com/markets?_q=AAPL"),
            ("NASDAQ:NVDA", "Will NVIDIA (NVDA) beat Q4 2026 EPS & guide above consensus?", 81.0, 4290000.0, "https://polymarket.com/markets?_q=NVDA"),
            ("NASDAQ:MSFT", "Will Microsoft (MSFT) beat Q4 2026 EPS estimate?", 77.0, 1460000.0, "https://polymarket.com/markets?_q=MSFT"),
            ("NASDAQ:GOOGL", "Will Alphabet (GOOGL) beat Q4 2026 EPS estimate?", 72.0, 1120000.0, "https://polymarket.com/markets?_q=GOOGL"),
            ("NASDAQ:AMZN", "Will Amazon (AMZN) beat Q4 2026 EPS estimate?", 79.0, 1590000.0, "https://polymarket.com/markets?_q=AMZN"),
            ("NASDAQ:AMD", "Will AMD beat Q4 2026 EPS & data-center revenue target?", 66.0, 940000.0, "https://polymarket.com/markets?_q=AMD"),
        ];
        for (sym, q, prob, vol, url) in poly_seeds.iter() {
            let _ = conn.execute(
                "INSERT OR IGNORE INTO polymarket_odds (symbol, question, yes_prob_pct, volume_usd, market_url, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, '2026-12-03T00:00:00Z')",
                params![sym, q, prob, vol, url],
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
