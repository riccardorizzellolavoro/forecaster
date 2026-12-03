/**
 * Local Dev / Browser Preview Portable Runner (Node 24+ `node:sqlite` + FTS5).
 * Mirrors the exact SQLite schema & FTS5 search of `src-tauri/src/lib.rs` so browser QA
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
