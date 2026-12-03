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

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct CalendarNoteEntry {
    date: String,
    content: String,
    updated_at: String,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct SavedPresetEntry {
    id: String,
    tool: String,
    name: String,
    config_json: String,
    updated_at: String,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct CuratedInsiderEntry {
    id: String,
    person_name: String,
    role_label: String,
    focus_symbols: String,
    added_at: String,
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

fn init_sqlite(db_path: &PathBuf, filings_dir: &PathBuf) -> Result<Connection, String> {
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
        CREATE TABLE IF NOT EXISTS calendar_notes (
            date TEXT PRIMARY KEY,
            content TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS saved_presets (
            id TEXT PRIMARY KEY,
            tool TEXT NOT NULL,
            name TEXT NOT NULL,
            config_json TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS qualitative_scores (
            symbol TEXT PRIMARY KEY,
            scores_json TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS kpi_segments (
            symbol TEXT PRIMARY KEY,
            payload_json TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS curated_insiders (
            id TEXT PRIMARY KEY,
            person_name TEXT NOT NULL,
            role_label TEXT NOT NULL,
            focus_symbols TEXT NOT NULL,
            added_at TEXT NOT NULL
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
            ("NASDAQ:RIVN", "Q2 '25", 1158.0, -1457.0, -1040.0),
            ("NASDAQ:RIVN", "Q3 '25", 1210.0, -1100.0, -820.0),
            ("NASDAQ:RIVN", "Q4 '25", 1420.0, -743.0, -510.0),
            ("NASDAQ:RIVN", "Q1 '26", 1590.0, -490.0, -280.0),
            ("NASDAQ:RIVN", "Q2 '26", 1780.0, -210.0, -65.0),
            ("NASDAQ:RIVN", "Q3 '26", 2040.0, 142.0, 118.0),
            ("NYSE:SNAP", "Q2 '25", 1237.0, -249.0, -73.0),
            ("NYSE:SNAP", "Q3 '25", 1373.0, -153.0, 42.0),
            ("NYSE:SNAP", "Q4 '25", 1557.0, -82.0, 110.0),
            ("NYSE:SNAP", "Q1 '26", 1412.0, -64.0, 88.0),
            ("NYSE:SNAP", "Q2 '26", 1528.0, -28.0, 124.0),
            ("NYSE:SNAP", "Q3 '26", 1685.0, 96.0, 198.0),
            ("NYSE:U", "Q2 '25", 449.0, -126.0, 18.0),
            ("NYSE:U", "Q3 '25", 462.0, -98.0, 32.0),
            ("NYSE:U", "Q4 '25", 495.0, -74.0, 54.0),
            ("NYSE:U", "Q1 '26", 518.0, -48.0, 62.0),
            ("NYSE:U", "Q2 '26", 542.0, -19.0, 78.0),
            ("NYSE:U", "Q3 '26", 584.0, 44.0, 105.0),
            ("NASDAQ:ROKU", "Q2 '25", 968.0, -34.0, 58.0),
            ("NASDAQ:ROKU", "Q3 '25", 1062.0, -19.0, 74.0),
            ("NASDAQ:ROKU", "Q4 '25", 1215.0, -28.0, 96.0),
            ("NASDAQ:ROKU", "Q1 '26", 1094.0, -14.0, 82.0),
            ("NASDAQ:ROKU", "Q2 '26", 1188.0, -6.0, 112.0),
            ("NASDAQ:ROKU", "Q3 '26", 1296.0, 68.0, 148.0),
            ("NYSE:SE", "Q2 '25", 3808.0, -92.0, 180.0),
            ("NYSE:SE", "Q3 '25", 4120.0, -64.0, 240.0),
            ("NYSE:SE", "Q4 '25", 4490.0, -41.0, 310.0),
            ("NYSE:SE", "Q1 '26", 4680.0, -29.0, 360.0),
            ("NYSE:SE", "Q2 '26", 4950.0, -11.0, 415.0),
            ("NYSE:SE", "Q3 '26", 5340.0, 286.0, 540.0),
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

    // Seed personal calendar date notes on first boot
    let cnotes_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM calendar_notes", [], |row| row.get(0))
        .unwrap_or(0);
    if cnotes_count == 0 {
        let note_seeds = [
            ("2026-12-10", "NVDA AMC: Watch Blackwell Ultra rack margin commentary & hyperscaler capex visibility."),
            ("2026-12-14", "AAPL & AMD AMC: Review Services GM trend + MI350X datacenter guide before sizing."),
            ("2026-12-16", "MSFT AMC & Ex-Div: Check Azure AI depreciation drag vs RPO growth."),
        ];
        for (dt, content) in note_seeds.iter() {
            let _ = conn.execute(
                "INSERT OR IGNORE INTO calendar_notes (date, content, updated_at) VALUES (?1, ?2, '2026-12-03T00:00:00Z')",
                params![dt, content],
            );
        }
    }

    // Seed starter saved tool presets on first boot
    let presets_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM saved_presets", [], |row| row.get(0))
        .unwrap_or(0);
    if presets_count == 0 {
        let preset_seeds = [
            ("preset-seas-santa", "seasonality", "Santa Rally (Nov 15 – Dec 31)", r#"{"startDoy":319,"endDoy":365,"horizon":20,"showDailyAvg":true}"#),
            ("preset-scr-undervalued", "screener", "Undervalued Rule of 40", r#"{"mode":"valuation","minUpside":"10","minRuleOf40":"40","minPiotroski":"7","category":"stocks"}"#),
            ("preset-cot-gold-gap", "cot", "Gold Disaggregated Gap", r#"{"cotCode":"GC1!","cotView":"gap","groupMode":"disaggregated","gapGroupA":"producers","gapGroupB":"managed_money"}"#),
            ("preset-mood-sub", "mood", "MMM + 3 Sub-Indicators", r#"{"showSubIndicators":true}"#),
        ];
        for (id, tool, name, cfg) in preset_seeds.iter() {
            let _ = conn.execute(
                "INSERT OR IGNORE INTO saved_presets (id, tool, name, config_json, updated_at) VALUES (?1, ?2, ?3, ?4, '2026-12-03T00:00:00Z')",
                params![id, tool, name, cfg],
            );
        }
    }

    // Seed curated notable insiders watchlist on first boot
    let curated_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM curated_insiders", [], |row| row.get(0))
        .unwrap_or(0);
    if curated_count == 0 {
        let curated_seeds = [
            ("cur-1", "Jamie Dimon", "Chairman & CEO · JPMorgan Chase", "NYSE:JPM"),
            ("cur-2", "Lisa Su", "Chair & CEO · AMD", "NASDAQ:AMD"),
            ("cur-3", "Greg Abel", "Vice Chairman · Berkshire Hathaway", "NYSE:BRK.B"),
            ("cur-4", "Rep. Nancy Pelosi", "US House (D-CA) · Tech Options", "NASDAQ:NVDA,NASDAQ:MSFT"),
            ("cur-5", "Arthur Levinson", "Chair of Board · Apple Inc.", "NASDAQ:AAPL"),
        ];
        for (id, person, role, syms) in curated_seeds.iter() {
            let _ = conn.execute(
                "INSERT OR IGNORE INTO curated_insiders (id, person_name, role_label, focus_symbols, added_at) VALUES (?1, ?2, ?3, ?4, '2026-12-03T00:00:00Z')",
                params![id, person, role, syms],
            );
        }
    }

    // Auto-seed sample earnings call transcripts into `<exe_dir>/data/filings/` + SQLite FTS5 on first boot
    let filings_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM filings", [], |row| row.get(0))
        .unwrap_or(0);
    if filings_count == 0 {
        let seeded_filings: [(&str, &str, &str, i64, &str, &str, &str, &str); 12] = [
            ("seed_aapl_q4_4", "NASDAQ:AAPL", "Transcript Q4 '26", 4, "[Transcript Q4 '26, ¶4]", "Tim Cook — CEO", "Opening Remarks & Services Record", "Apple delivered record Q4 fiscal 2026 revenue of $102.4 billion (+8.2% YoY), driven by Services reaching an all-time quarterly high of $27.8 billion (+13.4% YoY). Tone shifted constructively on multi-year Apple Intelligence upgrades compared to Q3."),
            ("seed_aapl_q4_12", "NASDAQ:AAPL", "Transcript Q4 '26", 12, "[Transcript Q4 '26, ¶12]", "Kevan Parekh — CFO", "Guidance & Capex Shifts", "Full-year FY26 capex totaled $12.8 billion (+29% YoY) for Apple Silicon Private Cloud Compute clusters, guided to ~$14.5 billion in FY27. Q1 FY27 revenue is guided +6% to +8% YoY with gross margin of 46.5%–47.5%."),
            ("seed_aapl_q4_16", "NASDAQ:AAPL", "Transcript Q4 '26", 16, "[Transcript Q4 '26, ¶16]", "Kevan Parekh — CFO", "Red Flags — Greater China & EU DMA", "Two ongoing risk areas: Greater China revenue declined 4.8% YoY to $14.9 billion amid intense local flagship competition, and EU Digital Markets Act (DMA) fee adjustments reduced European App Store take-rate growth by ~110 bps."),
            ("seed_aapl_q3_14", "NASDAQ:AAPL", "Transcript Q3 '26", 14, "[Transcript Q3 '26, ¶14]", "Kevan Parekh — CFO", "Q3 Tone, Margins & Buybacks", "On the Q3 '26 call, management tone was cautious pending EU/China AI regulatory sign-off. Q3 gross margin printed at 46.2% under a 140 bps FX headwind, while share repurchases totaled $24.5 billion."),
            ("seed_nvda_q4_5", "NASDAQ:NVDA", "Transcript Q4 '26", 5, "[Transcript Q4 '26, ¶5]", "Jensen Huang — CEO", "Blackwell Ultra Ramp & Guidance", "Q4 FY26 revenue surged 52% YoY to $44.8 billion led by Data Center ($40.1 billion). Q1 '27 revenue is guided at $47.5 billion (+/- 2%) with GAAP gross margin stabilizing around 73.0%–73.5%."),
            ("seed_nvda_q4_14", "NASDAQ:NVDA", "Transcript Q4 '26", 14, "[Transcript Q4 '26, ¶14]", "Colette Kress — CFO", "Red Flags — Concentration & Supply Commitments", "Two key risks: CoWoS/HBM4 purchase obligations rose to $34.2 billion, and the top four hyperscale cloud customers accounted for 47% of Data Center revenue in Q4 '26."),
            ("seed_msft_q4_12", "NASDAQ:MSFT", "Transcript Q4 '26", 12, "[Transcript Q4 '26, ¶12]", "Amy Hood — CFO", "Capex Surge & Margin Guidance", "Quarterly capex including finance leases reached $22.4 billion (TTM $81.6 billion), guided to $23.0–$24.0 billion next quarter. Intelligent Cloud gross margin is guided down 180 bps YoY on AI server depreciation."),
            ("seed_msft_q4_17", "NASDAQ:MSFT", "Transcript Q4 '26", 17, "[Transcript Q4 '26, ¶17]", "Amy Hood — CFO", "Red Flags — Power Bottlenecks & Depreciation", "Execution risks include utility power interconnect delays across three Tier-1 datacenter regions and rising depreciation expense reducing operating margin 95 bps sequentially to 44.1%."),
            ("seed_googl_q4_5", "NASDAQ:GOOGL", "Transcript Q4 '26", 5, "[Transcript Q4 '26, ¶5]", "Sundar Pichai — CEO", "Cloud Margin Expansion & Search", "Q4 '26 revenue reached $96.8 billion (+13.1% YoY), with Google Cloud surging 32% YoY to $13.6 billion at a 19.4% operating margin."),
            ("seed_googl_q4_12", "NASDAQ:GOOGL", "Transcript Q4 '26", 12, "[Transcript Q4 '26, ¶12]", "Anat Ashkenazi — CFO", "Capex Guidance & Red Flags", "FY26 capex totaled $57.8 billion, guided to $62 billion in FY27 for custom TPU v7 clusters. Key red flags include DOJ Search remedies and 80 bps FY27 depreciation margin drag."),
            ("seed_amzn_q4_6", "NASDAQ:AMZN", "Transcript Q4 '26", 6, "[Transcript Q4 '26, ¶6]", "Andrew Jassy — CEO", "AWS Trainium3 Adoption & Retail Margins", "AWS revenue accelerated 21% YoY to a $128 billion annualized run-rate with 37.8% operating margin as Trainium3 inference workloads lowered customer unit compute costs by 35%."),
            ("seed_amd_q4_7", "NASDAQ:AMD", "Transcript Q4 '26", 7, "[Transcript Q4 '26, ¶7]", "Lisa Su — CEO", "MI350X Data Center Ramp & Guidance", "Data Center GPU revenue doubled YoY to $8.9 billion in FY26 as hyperscale inference clusters adopted MI350X; gross margin expanded 210 bps YoY to 54.5%."),
        ];

        for (id, sym, doc_label, pnum, tag, speaker, title, content) in seeded_filings.iter() {
            let _ = conn.execute(
                "INSERT OR IGNORE INTO filings (id, symbol, doc_label, paragraph_num, citation_tag, speaker, section_title, content) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                params![id, sym, doc_label, pnum, tag, speaker, title, content],
            );
            let _ = conn.execute(
                "INSERT INTO filings_fts (id, symbol, section_title, content) VALUES (?1, ?2, ?3, ?4)",
                params![id, sym, title, content],
            );
        }

        // Write readable seed transcript files into `<exe_dir>/data/filings/`
        for sym in ["NASDAQ:AAPL", "NASDAQ:NVDA", "NASDAQ:MSFT", "NASDAQ:GOOGL", "NASDAQ:AMZN", "NASDAQ:AMD"] {
            let file_path = filings_dir.join(format!("{}_Q4_2026_Transcript.txt", sym.replace(':', "_")));
            if !file_path.exists() {
                let body: String = seeded_filings
                    .iter()
                    .filter(|r| r.1 == sym)
                    .map(|r| format!("{} {} — {}\n{}", r.4, r.5, r.6, r.7))
                    .collect::<Vec<_>>()
                    .join("\n\n");
                if !body.is_empty() {
                    let _ = fs::write(file_path, body);
                }
            }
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

// ---- Calendar Notes ----

#[tauri::command]
fn db_get_calendar_notes(state: State<'_, AppState>) -> Result<Vec<CalendarNoteEntry>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT date, content, updated_at FROM calendar_notes ORDER BY date ASC")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(CalendarNoteEntry {
                date: row.get(0)?,
                content: row.get(1)?,
                updated_at: row.get(2)?,
            })
        })
        .map_err(|e| e.to_string())?;
    Ok(rows.flatten().collect())
}

#[tauri::command]
fn db_save_calendar_note(
    state: State<'_, AppState>,
    date: String,
    content: String,
) -> Result<Vec<CalendarNoteEntry>, String> {
    {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        if content.trim().is_empty() {
            conn.execute("DELETE FROM calendar_notes WHERE date = ?1", params![date])
                .map_err(|e| e.to_string())?;
        } else {
            conn.execute(
                "INSERT OR REPLACE INTO calendar_notes (date, content, updated_at) VALUES (?1, ?2, datetime('now'))",
                params![date, content],
            )
            .map_err(|e| e.to_string())?;
        }
    }
    db_get_calendar_notes(state)
}

#[tauri::command]
fn db_delete_calendar_note(
    state: State<'_, AppState>,
    date: String,
) -> Result<Vec<CalendarNoteEntry>, String> {
    {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM calendar_notes WHERE date = ?1", params![date])
            .map_err(|e| e.to_string())?;
    }
    db_get_calendar_notes(state)
}

// ---- Saved Tool Presets ----

#[tauri::command]
fn db_get_presets(
    state: State<'_, AppState>,
    tool: Option<String>,
) -> Result<Vec<SavedPresetEntry>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut out = Vec::new();
    if let Some(t) = tool {
        let mut stmt = conn
            .prepare("SELECT id, tool, name, config_json, updated_at FROM saved_presets WHERE tool = ?1 ORDER BY updated_at DESC")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![t], |row| {
                Ok(SavedPresetEntry {
                    id: row.get(0)?,
                    tool: row.get(1)?,
                    name: row.get(2)?,
                    config_json: row.get(3)?,
                    updated_at: row.get(4)?,
                })
            })
            .map_err(|e| e.to_string())?;
        for r in rows.flatten() {
            out.push(r);
        }
    } else {
        let mut stmt = conn
            .prepare("SELECT id, tool, name, config_json, updated_at FROM saved_presets ORDER BY updated_at DESC")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                Ok(SavedPresetEntry {
                    id: row.get(0)?,
                    tool: row.get(1)?,
                    name: row.get(2)?,
                    config_json: row.get(3)?,
                    updated_at: row.get(4)?,
                })
            })
            .map_err(|e| e.to_string())?;
        for r in rows.flatten() {
            out.push(r);
        }
    }
    Ok(out)
}

#[tauri::command]
fn db_save_preset(
    state: State<'_, AppState>,
    id: String,
    tool: String,
    name: String,
    config_json: String,
) -> Result<Vec<SavedPresetEntry>, String> {
    {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT OR REPLACE INTO saved_presets (id, tool, name, config_json, updated_at) VALUES (?1, ?2, ?3, ?4, datetime('now'))",
            params![id, tool, name, config_json],
        )
        .map_err(|e| e.to_string())?;
    }
    db_get_presets(state, Some(tool))
}

#[tauri::command]
fn db_delete_preset(
    state: State<'_, AppState>,
    id: String,
    tool: String,
) -> Result<Vec<SavedPresetEntry>, String> {
    {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM saved_presets WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
    }
    db_get_presets(state, Some(tool))
}

// ---- Qualitative Scores & KPI Segments ----

#[tauri::command]
fn db_get_qualitative_score(state: State<'_, AppState>, symbol: String) -> Result<Option<String>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let res: Result<String, _> = conn.query_row(
        "SELECT scores_json FROM qualitative_scores WHERE symbol = ?1",
        params![symbol],
        |row| row.get(0),
    );
    Ok(res.ok())
}

#[tauri::command]
fn db_save_qualitative_score(
    state: State<'_, AppState>,
    symbol: String,
    scores_json: String,
) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT OR REPLACE INTO qualitative_scores (symbol, scores_json, updated_at) VALUES (?1, ?2, datetime('now'))",
        params![symbol, scores_json],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn db_get_kpi_segments(state: State<'_, AppState>, symbol: String) -> Result<Option<String>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let res: Result<String, _> = conn.query_row(
        "SELECT payload_json FROM kpi_segments WHERE symbol = ?1",
        params![symbol],
        |row| row.get(0),
    );
    Ok(res.ok())
}

#[tauri::command]
fn db_save_kpi_segments(
    state: State<'_, AppState>,
    symbol: String,
    payload_json: String,
) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT OR REPLACE INTO kpi_segments (symbol, payload_json, updated_at) VALUES (?1, ?2, datetime('now'))",
        params![symbol, payload_json],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

// ---- Curated Notable Insiders ----

#[tauri::command]
fn db_get_curated_insiders(state: State<'_, AppState>) -> Result<Vec<CuratedInsiderEntry>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT id, person_name, role_label, focus_symbols, added_at FROM curated_insiders ORDER BY added_at ASC")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(CuratedInsiderEntry {
                id: row.get(0)?,
                person_name: row.get(1)?,
                role_label: row.get(2)?,
                focus_symbols: row.get(3)?,
                added_at: row.get(4)?,
            })
        })
        .map_err(|e| e.to_string())?;
    Ok(rows.flatten().collect())
}

#[tauri::command]
fn db_save_curated_insider(
    state: State<'_, AppState>,
    id: String,
    person_name: String,
    role_label: String,
    focus_symbols: String,
) -> Result<Vec<CuratedInsiderEntry>, String> {
    {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT OR REPLACE INTO curated_insiders (id, person_name, role_label, focus_symbols, added_at) VALUES (?1, ?2, ?3, ?4, datetime('now'))",
            params![id, person_name, role_label, focus_symbols],
        )
        .map_err(|e| e.to_string())?;
    }
    db_get_curated_insiders(state)
}

#[tauri::command]
fn db_delete_curated_insider(
    state: State<'_, AppState>,
    id: String,
) -> Result<Vec<CuratedInsiderEntry>, String> {
    {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM curated_insiders WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
    }
    db_get_curated_insiders(state)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let (_data_dir, db_path, filings_dir, webview2_dir) = resolve_portable_dirs();

    // Force WebView2 user data folder into `<exe_dir>/data/webview2` (zero %APPDATA% usage!)
    std::env::set_var("WEBVIEW2_USER_DATA_FOLDER", &webview2_dir);

    let conn = init_sqlite(&db_path, &filings_dir).expect("failed to initialize portable SQLite database");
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
            db_get_calendar_notes,
            db_save_calendar_note,
            db_delete_calendar_note,
            db_get_presets,
            db_save_preset,
            db_delete_preset,
            db_get_qualitative_score,
            db_save_qualitative_score,
            db_get_kpi_segments,
            db_save_kpi_segments,
            db_get_curated_insiders,
            db_save_curated_insider,
            db_delete_curated_insider,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Forecaster Terminal");
}
