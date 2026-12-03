/**
 * Local Dev / Browser Preview Portable Runner (Node 24+ `node:sqlite` + FTS5).
 * Mirrors the exact SQLite schema, seeds & FTS5 search of `src-tauri/src/lib.rs` so browser QA
 * tests the exact static export (`frontend/out`) against `./dist-portable/data/forecaster.db`.
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "127.0.0.1";
const APP_DIR = path.join(ROOT, "frontend", "out");
const DATA_DIR = path.join(ROOT, "dist-portable", "data");
const FILINGS_DIR = path.join(DATA_DIR, "filings");
const DB_PATH = path.join(DATA_DIR, "forecaster.db");

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(FILINGS_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec(`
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
`);

const DEFAULT_WATCHLIST = [
  ["NASDAQ:AAPL", "Apple Inc.", "stocks"],
  ["NASDAQ:NVDA", "NVIDIA Corp.", "stocks"],
  ["NASDAQ:GOOGL", "Alphabet Inc.", "stocks"],
  ["FOREXCOM:SPXUSD", "S&P 500 Index", "indices"],
  ["TVC:US10Y", "US 10-Year Treasury Yield", "bonds"],
  ["FX:EURUSD", "Euro / US Dollar", "forex"],
  ["BINANCE:BTCUSDT", "Bitcoin / Tether", "crypto"],
  ["COMEX:GC1!", "Gold Futures (COMEX)", "futures"],
];

if ((db.prepare("SELECT COUNT(*) as cnt FROM watchlist").get()?.cnt ?? 0) === 0) {
  const ins = db.prepare(
    "INSERT OR IGNORE INTO watchlist (symbol, label, category, added_at) VALUES (?, ?, ?, ?)"
  );
  DEFAULT_WATCHLIST.forEach(([sym, label, cat], i) => {
    ins.run(sym, label, cat, `2026-12-01T00:00:0${i}Z`);
  });
}

if ((db.prepare("SELECT COUNT(*) as cnt FROM quarterly_financials").get()?.cnt ?? 0) === 0) {
  const insQ = db.prepare(
    "INSERT OR IGNORE INTO quarterly_financials (symbol, quarter, revenue_m, net_income_m, fcf_m) VALUES (?, ?, ?, ?, ?)"
  );
  [
    ["NASDAQ:RIVN", "Q2 '25", 1158, -1457, -1040],
    ["NASDAQ:RIVN", "Q3 '25", 1210, -1100, -820],
    ["NASDAQ:RIVN", "Q4 '25", 1420, -743, -510],
    ["NASDAQ:RIVN", "Q1 '26", 1590, -490, -280],
    ["NASDAQ:RIVN", "Q2 '26", 1780, -210, -65],
    ["NASDAQ:RIVN", "Q3 '26", 2040, 142, 118],
    ["NYSE:SNAP", "Q2 '25", 1237, -249, -73],
    ["NYSE:SNAP", "Q3 '25", 1373, -153, 42],
    ["NYSE:SNAP", "Q4 '25", 1557, -82, 110],
    ["NYSE:SNAP", "Q1 '26", 1412, -64, 88],
    ["NYSE:SNAP", "Q2 '26", 1528, -28, 124],
    ["NYSE:SNAP", "Q3 '26", 1685, 96, 198],
    ["NYSE:U", "Q2 '25", 449, -126, 18],
    ["NYSE:U", "Q3 '25", 462, -98, 32],
    ["NYSE:U", "Q4 '25", 495, -74, 54],
    ["NYSE:U", "Q1 '26", 518, -48, 62],
    ["NYSE:U", "Q2 '26", 542, -19, 78],
    ["NYSE:U", "Q3 '26", 584, 44, 105],
    ["NASDAQ:ROKU", "Q2 '25", 968, -34, 58],
    ["NASDAQ:ROKU", "Q3 '25", 1062, -19, 74],
    ["NASDAQ:ROKU", "Q4 '25", 1215, -28, 96],
    ["NASDAQ:ROKU", "Q1 '26", 1094, -14, 82],
    ["NASDAQ:ROKU", "Q2 '26", 1188, -6, 112],
    ["NASDAQ:ROKU", "Q3 '26", 1296, 68, 148],
    ["NYSE:SE", "Q2 '25", 3808, -92, 180],
    ["NYSE:SE", "Q3 '25", 4120, -64, 240],
    ["NYSE:SE", "Q4 '25", 4490, -41, 310],
    ["NYSE:SE", "Q1 '26", 4680, -29, 360],
    ["NYSE:SE", "Q2 '26", 4950, -11, 415],
    ["NYSE:SE", "Q3 '26", 5340, 286, 540],
  ].forEach((r) => insQ.run(...r));
}

if ((db.prepare("SELECT COUNT(*) as cnt FROM calendar_events").get()?.cnt ?? 0) === 0) {
  const insC = db.prepare(
    "INSERT OR IGNORE INTO calendar_events (id, symbol, event_type, event_date, market_cap_b, eps_estimate, dividend_amount, metadata_json) VALUES (?, ?, ?, ?, ?, ?, ?, '{}')"
  );
  [
    ["earn-nvda-20261210", "NASDAQ:NVDA", "earnings", "2026-12-10", 3778, 1.04, 0],
    ["earn-aapl-20261214", "NASDAQ:AAPL", "earnings", "2026-12-14", 3747, 2.38, 0],
    ["earn-msft-20261216", "NASDAQ:MSFT", "earnings", "2026-12-16", 3441, 3.46, 0],
    ["earn-googl-20261217", "NASDAQ:GOOGL", "earnings", "2026-12-17", 2310, 2.28, 0],
    ["earn-amzn-20261218", "NASDAQ:AMZN", "earnings", "2026-12-18", 2295, 1.84, 0],
    ["earn-meta-20261221", "NASDAQ:META", "earnings", "2026-12-21", 1580, 6.62, 0],
    ["earn-jpm-20261222", "NYSE:JPM", "earnings", "2026-12-22", 674, 4.58, 0],
    ["earn-amd-20261223", "NASDAQ:AMD", "earnings", "2026-12-23", 231, 1.48, 0],
    ["div-aapl-20261211", "NASDAQ:AAPL", "dividend", "2026-12-11", 3747, 0, 0.26],
    ["div-jpm-20261215", "NYSE:JPM", "dividend", "2026-12-15", 674, 0, 1.3],
  ].forEach((r) => insC.run(...r));
}

if ((db.prepare("SELECT COUNT(*) as cnt FROM polymarket_odds").get()?.cnt ?? 0) === 0) {
  const insP = db.prepare(
    "INSERT OR IGNORE INTO polymarket_odds (symbol, question, yes_prob_pct, volume_usd, market_url, updated_at) VALUES (?, ?, ?, ?, ?, '2026-12-03T00:00:00Z')"
  );
  [
    ["NASDAQ:AAPL", "Will Apple (AAPL) beat Q4 2026 consensus EPS?", 74, 1840000, "https://polymarket.com/markets?_q=AAPL"],
    ["NASDAQ:NVDA", "Will NVIDIA (NVDA) beat Q4 2026 EPS & guide above consensus?", 81, 4290000, "https://polymarket.com/markets?_q=NVDA"],
    ["NASDAQ:MSFT", "Will Microsoft (MSFT) beat Q4 2026 EPS estimate?", 77, 1460000, "https://polymarket.com/markets?_q=MSFT"],
    ["NASDAQ:GOOGL", "Will Alphabet (GOOGL) beat Q4 2026 EPS estimate?", 72, 1120000, "https://polymarket.com/markets?_q=GOOGL"],
    ["NASDAQ:AMZN", "Will Amazon (AMZN) beat Q4 2026 EPS estimate?", 79, 1590000, "https://polymarket.com/markets?_q=AMZN"],
    ["NASDAQ:AMD", "Will AMD beat Q4 2026 EPS & data-center revenue target?", 66, 940000, "https://polymarket.com/markets?_q=AMD"],
  ].forEach((r) => insP.run(...r));
}

if ((db.prepare("SELECT COUNT(*) as cnt FROM calendar_notes").get()?.cnt ?? 0) === 0) {
  const insCn = db.prepare(
    "INSERT OR IGNORE INTO calendar_notes (date, content, updated_at) VALUES (?, ?, '2026-12-03T00:00:00Z')"
  );
  [
    ["2026-12-10", "NVDA AMC: Watch Blackwell Ultra rack margin commentary & hyperscaler capex visibility."],
    ["2026-12-14", "AAPL & AMD AMC: Review Services GM trend + MI350X datacenter guide before sizing."],
    ["2026-12-16", "MSFT AMC & Ex-Div: Check Azure AI depreciation drag vs RPO growth."],
  ].forEach((r) => insCn.run(...r));
}

if ((db.prepare("SELECT COUNT(*) as cnt FROM saved_presets").get()?.cnt ?? 0) === 0) {
  const insPr = db.prepare(
    "INSERT OR IGNORE INTO saved_presets (id, tool, name, config_json, updated_at) VALUES (?, ?, ?, ?, '2026-12-03T00:00:00Z')"
  );
  [
    ["preset-seas-santa", "seasonality", "Santa Rally (Nov 15 – Dec 31)", JSON.stringify({ startDoy: 319, endDoy: 365, horizon: 20, showDailyAvg: true })],
    ["preset-scr-undervalued", "screener", "Undervalued Rule of 40", JSON.stringify({ mode: "valuation", minUpside: "10", minRuleOf40: "40", minPiotroski: "7", category: "stocks" })],
    ["preset-cot-gold-gap", "cot", "Gold Disaggregated Gap", JSON.stringify({ cotCode: "GC1!", cotView: "gap", groupMode: "disaggregated", gapGroupA: "producers", gapGroupB: "managed_money" })],
    ["preset-mood-sub", "mood", "MMM + 3 Sub-Indicators", JSON.stringify({ showSubIndicators: true })],
  ].forEach((r) => insPr.run(...r));
}

if ((db.prepare("SELECT COUNT(*) as cnt FROM curated_insiders").get()?.cnt ?? 0) === 0) {
  const insCi = db.prepare(
    "INSERT OR IGNORE INTO curated_insiders (id, person_name, role_label, focus_symbols, added_at) VALUES (?, ?, ?, ?, '2026-12-03T00:00:00Z')"
  );
  [
    ["cur-1", "Jamie Dimon", "Chairman & CEO · JPMorgan Chase", "NYSE:JPM"],
    ["cur-2", "Lisa Su", "Chair & CEO · AMD", "NASDAQ:AMD"],
    ["cur-3", "Greg Abel", "Vice Chairman · Berkshire Hathaway", "NYSE:BRK.B"],
    ["cur-4", "Rep. Nancy Pelosi", "US House (D-CA) · Tech Options", "NASDAQ:NVDA,NASDAQ:MSFT"],
    ["cur-5", "Arthur Levinson", "Chair of Board · Apple Inc.", "NASDAQ:AAPL"],
  ].forEach((r) => insCi.run(...r));
}

if ((db.prepare("SELECT COUNT(*) as cnt FROM filings").get()?.cnt ?? 0) === 0) {
  const seededFilings = [
    ["seed_aapl_q4_4", "NASDAQ:AAPL", "Transcript Q4 '26", 4, "[Transcript Q4 '26, ¶4]", "Tim Cook — CEO", "Opening Remarks & Services Record", "Apple delivered record Q4 fiscal 2026 revenue of $102.4 billion (+8.2% YoY), driven by Services reaching an all-time quarterly high of $27.8 billion (+13.4% YoY). Tone shifted constructively on multi-year Apple Intelligence upgrades compared to Q3."],
    ["seed_aapl_q4_12", "NASDAQ:AAPL", "Transcript Q4 '26", 12, "[Transcript Q4 '26, ¶12]", "Kevan Parekh — CFO", "Guidance & Capex Shifts", "Full-year FY26 capex totaled $12.8 billion (+29% YoY) for Apple Silicon Private Cloud Compute clusters, guided to ~$14.5 billion in FY27. Q1 FY27 revenue is guided +6% to +8% YoY with gross margin of 46.5%–47.5%."],
    ["seed_aapl_q4_16", "NASDAQ:AAPL", "Transcript Q4 '26", 16, "[Transcript Q4 '26, ¶16]", "Kevan Parekh — CFO", "Red Flags — Greater China & EU DMA", "Two ongoing risk areas: Greater China revenue declined 4.8% YoY to $14.9 billion amid intense local flagship competition, and EU Digital Markets Act (DMA) fee adjustments reduced European App Store take-rate growth by ~110 bps."],
    ["seed_aapl_q3_14", "NASDAQ:AAPL", "Transcript Q3 '26", 14, "[Transcript Q3 '26, ¶14]", "Kevan Parekh — CFO", "Q3 Tone, Margins & Buybacks", "On the Q3 '26 call, management tone was cautious pending EU/China AI regulatory sign-off. Q3 gross margin printed at 46.2% under a 140 bps FX headwind, while share repurchases totaled $24.5 billion."],
    ["seed_nvda_q4_5", "NASDAQ:NVDA", "Transcript Q4 '26", 5, "[Transcript Q4 '26, ¶5]", "Jensen Huang — CEO", "Blackwell Ultra Ramp & Guidance", "Q4 FY26 revenue surged 52% YoY to $44.8 billion led by Data Center ($40.1 billion). Q1 '27 revenue is guided at $47.5 billion (+/- 2%) with GAAP gross margin stabilizing around 73.0%–73.5%."],
    ["seed_nvda_q4_14", "NASDAQ:NVDA", "Transcript Q4 '26", 14, "[Transcript Q4 '26, ¶14]", "Colette Kress — CFO", "Red Flags — Concentration & Supply Commitments", "Two key risks: CoWoS/HBM4 purchase obligations rose to $34.2 billion, and the top four hyperscale cloud customers accounted for 47% of Data Center revenue in Q4 '26."],
    ["seed_msft_q4_12", "NASDAQ:MSFT", "Transcript Q4 '26", 12, "[Transcript Q4 '26, ¶12]", "Amy Hood — CFO", "Capex Surge & Margin Guidance", "Quarterly capex including finance leases reached $22.4 billion (TTM $81.6 billion), guided to $23.0–$24.0 billion next quarter. Intelligent Cloud gross margin is guided down 180 bps YoY on AI server depreciation."],
    ["seed_msft_q4_17", "NASDAQ:MSFT", "Transcript Q4 '26", 17, "[Transcript Q4 '26, ¶17]", "Amy Hood — CFO", "Red Flags — Power Bottlenecks & Depreciation", "Execution risks include utility power interconnect delays across three Tier-1 datacenter regions and rising depreciation expense reducing operating margin 95 bps sequentially to 44.1%."],
    ["seed_googl_q4_5", "NASDAQ:GOOGL", "Transcript Q4 '26", 5, "[Transcript Q4 '26, ¶5]", "Sundar Pichai — CEO", "Cloud Margin Expansion & Search", "Q4 '26 revenue reached $96.8 billion (+13.1% YoY), with Google Cloud surging 32% YoY to $13.6 billion at a 19.4% operating margin."],
    ["seed_googl_q4_12", "NASDAQ:GOOGL", "Transcript Q4 '26", 12, "[Transcript Q4 '26, ¶12]", "Anat Ashkenazi — CFO", "Capex Guidance & Red Flags", "FY26 capex totaled $57.8 billion, guided to $62 billion in FY27 for custom TPU v7 clusters. Key red flags include DOJ Search remedies and 80 bps FY27 depreciation margin drag."],
    ["seed_amzn_q4_6", "NASDAQ:AMZN", "Transcript Q4 '26", 6, "[Transcript Q4 '26, ¶6]", "Andrew Jassy — CEO", "AWS Trainium3 Adoption & Retail Margins", "AWS revenue accelerated 21% YoY to a $128 billion annualized run-rate with 37.8% operating margin as Trainium3 inference workloads lowered customer unit compute costs by 35%."],
    ["seed_amd_q4_7", "NASDAQ:AMD", "Transcript Q4 '26", 7, "[Transcript Q4 '26, ¶7]", "Lisa Su — CEO", "MI350X Data Center Ramp & Guidance", "Data Center GPU revenue doubled YoY to $8.9 billion in FY26 as hyperscale inference clusters adopted MI350X; gross margin expanded 210 bps YoY to 54.5%."],
  ];
  const insF = db.prepare(
    "INSERT OR IGNORE INTO filings (id, symbol, doc_label, paragraph_num, citation_tag, speaker, section_title, content) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  );
  const insFts = db.prepare(
    "INSERT INTO filings_fts (id, symbol, section_title, content) VALUES (?, ?, ?, ?)"
  );
  for (const r of seededFilings) {
    insF.run(...r);
    insFts.run(r[0], r[1], r[6], r[7]);
  }
  for (const sym of ["NASDAQ:AAPL", "NASDAQ:NVDA", "NASDAQ:MSFT", "NASDAQ:GOOGL", "NASDAQ:AMZN", "NASDAQ:AMD"]) {
    const filePath = path.join(FILINGS_DIR, `${sym.replace(/:/g, "_")}_Q4_2026_Transcript.txt`);
    if (!fs.existsSync(filePath)) {
      const body = seededFilings
        .filter((r) => r[1] === sym)
        .map((r) => `${r[4]} ${r[5]} — ${r[6]}\n${r[7]}`)
        .join("\n\n");
      if (body) fs.writeFileSync(filePath, body, "utf8");
    }
  }
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try {
        const txt = Buffer.concat(chunks).toString("utf8");
        resolve(txt ? JSON.parse(txt) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url || "/", `http://${HOST}:${PORT}`);
    const pathname = decodeURIComponent(urlObj.pathname);

    if (pathname === "/__sqlite/health" && req.method === "GET") {
      return sendJson(res, 200, {
        ok: true,
        dbPath: "./data/forecaster.db",
        filingsDir: "./data/filings",
      });
    }

    if (pathname === "/__sqlite/watchlist" && req.method === "GET") {
      const rows = db
        .prepare("SELECT symbol, label, category, added_at as addedAt FROM watchlist ORDER BY added_at ASC")
        .all();
      return sendJson(res, 200, rows);
    }

    if (pathname === "/__sqlite/watchlist/toggle" && req.method === "POST") {
      const body = await readBody(req);
      const symbol = String(body.symbol || "").trim().toUpperCase();
      const exists = db.prepare("SELECT symbol FROM watchlist WHERE symbol = ?").get(symbol);
      if (exists) {
        db.prepare("DELETE FROM watchlist WHERE symbol = ?").run(symbol);
      } else {
        db.prepare(
          "INSERT OR REPLACE INTO watchlist (symbol, label, category, added_at) VALUES (?, ?, ?, ?)"
        ).run(symbol, String(body.label || symbol), String(body.category || "stocks"), new Date().toISOString());
      }
      return sendJson(
        res,
        200,
        db.prepare("SELECT symbol, label, category, added_at as addedAt FROM watchlist ORDER BY added_at ASC").all()
      );
    }

    if (pathname === "/__sqlite/notes" && req.method === "GET") {
      const symbol = String(urlObj.searchParams.get("symbol") || "").trim().toUpperCase();
      const row = db.prepare("SELECT content FROM notes WHERE symbol = ?").get(symbol);
      return sendJson(res, 200, { symbol, content: row?.content ?? "" });
    }

    if (pathname === "/__sqlite/notes" && req.method === "POST") {
      const body = await readBody(req);
      db.prepare("INSERT OR REPLACE INTO notes (symbol, content, updated_at) VALUES (?, ?, ?)").run(
        String(body.symbol || "").trim().toUpperCase(),
        String(body.content ?? ""),
        new Date().toISOString()
      );
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === "/__sqlite/kv" && req.method === "GET") {
      const key = String(urlObj.searchParams.get("key") || "");
      const row = db.prepare("SELECT value_json FROM kv_store WHERE key = ?").get(key);
      return sendJson(res, 200, row ? { found: true, value: JSON.parse(row.value_json) } : { found: false });
    }

    if (pathname === "/__sqlite/kv" && req.method === "POST") {
      const body = await readBody(req);
      db.prepare("INSERT OR REPLACE INTO kv_store (key, value_json, updated_at) VALUES (?, ?, ?)").run(
        String(body.key || ""),
        JSON.stringify(body.value ?? null),
        new Date().toISOString()
      );
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === "/__sqlite/filings" && req.method === "GET") {
      const symbol = String(urlObj.searchParams.get("symbol") || "").trim().toUpperCase();
      const rows = db
        .prepare(
          "SELECT id, symbol, doc_label as docLabel, paragraph_num as paragraphNum, citation_tag as citationTag, speaker, section_title as sectionTitle, content FROM filings WHERE symbol = ? ORDER BY doc_label ASC, paragraph_num ASC"
        )
        .all(symbol);
      return sendJson(res, 200, rows);
    }

    if (pathname === "/__sqlite/filings/import" && req.method === "POST") {
      const body = await readBody(req);
      const symbol = String(body.symbol || "").trim().toUpperCase();
      const fileName = String(body.fileName || "filing.txt").replace(/[^a-zA-Z0-9._-]/g, "_");
      fs.writeFileSync(
        path.join(FILINGS_DIR, `${symbol.replace(/:/g, "_")}_${fileName}`),
        String(body.rawText || ""),
        "utf8"
      );
      for (const p of body.paragraphs || []) {
        db.prepare("DELETE FROM filings_fts WHERE id = ?").run(p.id);
        db.prepare(
          "INSERT OR REPLACE INTO filings (id, symbol, doc_label, paragraph_num, citation_tag, speaker, section_title, content) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
        ).run(p.id, symbol, p.docLabel, p.paragraphNum, p.citationTag, p.speaker, p.sectionTitle, p.content);
        db.prepare("INSERT INTO filings_fts (id, symbol, section_title, content) VALUES (?, ?, ?, ?)").run(
          p.id,
          symbol,
          p.sectionTitle,
          p.content
        );
      }
      const rows = db
        .prepare(
          "SELECT id, symbol, doc_label as docLabel, paragraph_num as paragraphNum, citation_tag as citationTag, speaker, section_title as sectionTitle, content FROM filings WHERE symbol = ? ORDER BY doc_label ASC, paragraph_num ASC"
        )
        .all(symbol);
      return sendJson(res, 200, rows);
    }

    if (pathname === "/__sqlite/filings/search" && req.method === "GET") {
      const symbol = String(urlObj.searchParams.get("symbol") || "").trim().toUpperCase();
      const q = String(urlObj.searchParams.get("q") || "");
      const tokens = q
        .split(/[^a-zA-Z0-9]+/)
        .filter((t) => t.length >= 3)
        .map((t) => `"${t}"`);
      if (tokens.length === 0) return sendJson(res, 200, []);
      const rows = db
        .prepare(
          `SELECT f.id, f.symbol, f.doc_label as docLabel, f.paragraph_num as paragraphNum, f.citation_tag as citationTag, f.speaker, f.section_title as sectionTitle, f.content
           FROM filings_fts ft JOIN filings f ON f.id = ft.id
           WHERE f.symbol = ? AND filings_fts MATCH ? LIMIT 6`
        )
        .all(symbol, tokens.join(" OR "));
      return sendJson(res, 200, rows);
    }

    // ---- Calendar Notes ----
    if (pathname === "/__sqlite/calendar-notes" && req.method === "GET") {
      return sendJson(
        res,
        200,
        db.prepare("SELECT date, content, updated_at as updatedAt FROM calendar_notes ORDER BY date ASC").all()
      );
    }
    if (pathname === "/__sqlite/calendar-notes" && req.method === "POST") {
      const body = await readBody(req);
      const date = String(body.date || "").trim();
      const content = String(body.content || "");
      if (!content.trim()) {
        db.prepare("DELETE FROM calendar_notes WHERE date = ?").run(date);
      } else {
        db.prepare("INSERT OR REPLACE INTO calendar_notes (date, content, updated_at) VALUES (?, ?, ?)").run(
          date,
          content,
          new Date().toISOString()
        );
      }
      return sendJson(
        res,
        200,
        db.prepare("SELECT date, content, updated_at as updatedAt FROM calendar_notes ORDER BY date ASC").all()
      );
    }
    if (pathname === "/__sqlite/calendar-notes" && req.method === "DELETE") {
      const date = String(urlObj.searchParams.get("date") || "").trim();
      db.prepare("DELETE FROM calendar_notes WHERE date = ?").run(date);
      return sendJson(
        res,
        200,
        db.prepare("SELECT date, content, updated_at as updatedAt FROM calendar_notes ORDER BY date ASC").all()
      );
    }

    // ---- Saved Tool Presets ----
    if (pathname === "/__sqlite/presets" && req.method === "GET") {
      const tool = urlObj.searchParams.get("tool");
      const rows = tool
        ? db.prepare("SELECT id, tool, name, config_json as configJson, updated_at as updatedAt FROM saved_presets WHERE tool = ? ORDER BY updated_at DESC").all(tool)
        : db.prepare("SELECT id, tool, name, config_json as configJson, updated_at as updatedAt FROM saved_presets ORDER BY updated_at DESC").all();
      return sendJson(res, 200, rows);
    }
    if (pathname === "/__sqlite/presets" && req.method === "POST") {
      const body = await readBody(req);
      const id = String(body.id || `preset-${Date.now()}`);
      const tool = String(body.tool || "screener");
      const name = String(body.name || "Untitled Preset");
      const configJson = typeof body.configJson === "string" ? body.configJson : JSON.stringify(body.config ?? {});
      db.prepare("INSERT OR REPLACE INTO saved_presets (id, tool, name, config_json, updated_at) VALUES (?, ?, ?, ?, ?)").run(
        id,
        tool,
        name,
        configJson,
        new Date().toISOString()
      );
      return sendJson(
        res,
        200,
        db.prepare("SELECT id, tool, name, config_json as configJson, updated_at as updatedAt FROM saved_presets WHERE tool = ? ORDER BY updated_at DESC").all(tool)
      );
    }
    if (pathname === "/__sqlite/presets" && req.method === "DELETE") {
      const id = String(urlObj.searchParams.get("id") || "");
      const tool = String(urlObj.searchParams.get("tool") || "");
      db.prepare("DELETE FROM saved_presets WHERE id = ?").run(id);
      const rows = tool
        ? db.prepare("SELECT id, tool, name, config_json as configJson, updated_at as updatedAt FROM saved_presets WHERE tool = ? ORDER BY updated_at DESC").all(tool)
        : db.prepare("SELECT id, tool, name, config_json as configJson, updated_at as updatedAt FROM saved_presets ORDER BY updated_at DESC").all();
      return sendJson(res, 200, rows);
    }

    // ---- Qualitative Scores ----
    if (pathname === "/__sqlite/qualitative" && req.method === "GET") {
      const symbol = String(urlObj.searchParams.get("symbol") || "").trim().toUpperCase();
      const row = db.prepare("SELECT scores_json FROM qualitative_scores WHERE symbol = ?").get(symbol);
      return sendJson(res, 200, row ? { found: true, value: JSON.parse(row.scores_json) } : { found: false });
    }
    if (pathname === "/__sqlite/qualitative" && req.method === "POST") {
      const body = await readBody(req);
      const symbol = String(body.symbol || "").trim().toUpperCase();
      db.prepare("INSERT OR REPLACE INTO qualitative_scores (symbol, scores_json, updated_at) VALUES (?, ?, ?)").run(
        symbol,
        JSON.stringify(body.scores ?? {}),
        new Date().toISOString()
      );
      return sendJson(res, 200, { ok: true });
    }

    // ---- KPI Segments ----
    if (pathname === "/__sqlite/kpi-segments" && req.method === "GET") {
      const symbol = String(urlObj.searchParams.get("symbol") || "").trim().toUpperCase();
      const row = db.prepare("SELECT payload_json FROM kpi_segments WHERE symbol = ?").get(symbol);
      return sendJson(res, 200, row ? { found: true, value: JSON.parse(row.payload_json) } : { found: false });
    }
    if (pathname === "/__sqlite/kpi-segments" && req.method === "POST") {
      const body = await readBody(req);
      const symbol = String(body.symbol || "").trim().toUpperCase();
      db.prepare("INSERT OR REPLACE INTO kpi_segments (symbol, payload_json, updated_at) VALUES (?, ?, ?)").run(
        symbol,
        JSON.stringify(body.payload ?? {}),
        new Date().toISOString()
      );
      return sendJson(res, 200, { ok: true });
    }

    // ---- Curated Notable Insiders ----
    if (pathname === "/__sqlite/curated-insiders" && req.method === "GET") {
      return sendJson(
        res,
        200,
        db.prepare("SELECT id, person_name as personName, role_label as roleLabel, focus_symbols as focusSymbols, added_at as addedAt FROM curated_insiders ORDER BY added_at ASC").all()
      );
    }
    if (pathname === "/__sqlite/curated-insiders" && req.method === "POST") {
      const body = await readBody(req);
      const id = String(body.id || `cur-${Date.now()}`);
      db.prepare("INSERT OR REPLACE INTO curated_insiders (id, person_name, role_label, focus_symbols, added_at) VALUES (?, ?, ?, ?, ?)").run(
        id,
        String(body.personName || "").trim(),
        String(body.roleLabel || "").trim(),
        String(body.focusSymbols || "").trim(),
        new Date().toISOString()
      );
      return sendJson(
        res,
        200,
        db.prepare("SELECT id, person_name as personName, role_label as roleLabel, focus_symbols as focusSymbols, added_at as addedAt FROM curated_insiders ORDER BY added_at ASC").all()
      );
    }
    if (pathname === "/__sqlite/curated-insiders" && req.method === "DELETE") {
      const id = String(urlObj.searchParams.get("id") || "");
      db.prepare("DELETE FROM curated_insiders WHERE id = ?").run(id);
      return sendJson(
        res,
        200,
        db.prepare("SELECT id, person_name as personName, role_label as roleLabel, focus_symbols as focusSymbols, added_at as addedAt FROM curated_insiders ORDER BY added_at ASC").all()
      );
    }

    const safeRel = path.normalize(pathname).replace(/^(\.\.[/\\])+/, "");
    let target = path.join(APP_DIR, safeRel === "/" || safeRel === "\\" ? "index.html" : safeRel);
    if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
      target = path.join(target, "index.html");
    }
    if (!fs.existsSync(target)) {
      target = path.join(APP_DIR, "index.html");
    }
    const ext = path.extname(target).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    fs.createReadStream(target).pipe(res);
  } catch (err) {
    sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Forecaster Terminal Preview ready at http://${HOST}:${PORT}`);
  console.log(`SQLite database: ${DB_PATH}`);
});
