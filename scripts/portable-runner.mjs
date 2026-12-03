/**
 * Forecaster Terminal — Zero-Dependency Portable Runner (Node 24+ built-in `node:sqlite`).
 * Serves the static Next.js export (`./app`) and persists watchlists, notes, layout preferences,
 * valuation overrides, and cached COT datasets in `./data/forecaster.db` relative to this file.
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "127.0.0.1";
const APP_DIR = path.join(__dirname, "app");
const DATA_DIR = path.join(__dirname, "data");
const DB_PATH = path.join(DATA_DIR, "forecaster.db");

fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec(`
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
`);

const DEFAULT_WATCHLIST = [
  ["NASDAQ:AAPL", "Apple Inc.", "stocks"],
  ["NASDAQ:NVDA", "NVIDIA Corp.", "stocks"],
  ["TVC:US10Y", "US 10-Year Treasury Yield", "bonds"],
  ["FX:EURUSD", "Euro / US Dollar", "forex"],
  ["BINANCE:BTCUSDT", "Bitcoin / Tether", "crypto"],
  ["COMEX:GC1!", "Gold Futures (COMEX)", "futures"],
];

const countRow = db.prepare("SELECT COUNT(*) as cnt FROM watchlist").get();
if ((countRow?.cnt ?? 0) === 0) {
  const ins = db.prepare(
    "INSERT OR IGNORE INTO watchlist (symbol, label, category, added_at) VALUES (?, ?, ?, ?)"
  );
  const now = new Date().toISOString();
  for (const [sym, label, cat] of DEFAULT_WATCHLIST) {
    ins.run(sym, label, cat, now);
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
  ".txt": "text/plain; charset=utf-8",
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try {
        const txt = Buffer.concat(chunks).toString("utf8");
        resolve(txt ? JSON.parse(txt) : {});
      } catch (err) {
        reject(err);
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

    // ---- Embedded SQLite Bridge API ----
    if (pathname === "/__sqlite/health" && req.method === "GET") {
      return sendJson(res, 200, { ok: true, dbPath: "./data/forecaster.db" });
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
      if (!symbol) return sendJson(res, 400, { error: "symbol required" });
      const existing = db.prepare("SELECT symbol FROM watchlist WHERE symbol = ?").get(symbol);
      if (existing) {
        db.prepare("DELETE FROM watchlist WHERE symbol = ?").run(symbol);
      } else {
        db.prepare(
          "INSERT OR REPLACE INTO watchlist (symbol, label, category, added_at) VALUES (?, ?, ?, ?)"
        ).run(
          symbol,
          String(body.label || symbol.split(":")[1] || symbol),
          String(body.category || "stocks"),
          new Date().toISOString()
        );
      }
      const rows = db
        .prepare("SELECT symbol, label, category, added_at as addedAt FROM watchlist ORDER BY added_at ASC")
        .all();
      return sendJson(res, 200, rows);
    }

    if (pathname === "/__sqlite/notes" && req.method === "GET") {
      const symbol = String(urlObj.searchParams.get("symbol") || "").trim().toUpperCase();
      const row = db.prepare("SELECT content FROM notes WHERE symbol = ?").get(symbol);
      return sendJson(res, 200, { symbol, content: row?.content ?? "" });
    }

    if (pathname === "/__sqlite/notes" && req.method === "POST") {
      const body = await readBody(req);
      const symbol = String(body.symbol || "").trim().toUpperCase();
      const content = String(body.content ?? "");
      db.prepare("INSERT OR REPLACE INTO notes (symbol, content, updated_at) VALUES (?, ?, ?)").run(
        symbol,
        content,
        new Date().toISOString()
      );
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === "/__sqlite/kv" && req.method === "GET") {
      const key = String(urlObj.searchParams.get("key") || "");
      const row = db.prepare("SELECT value_json FROM kv_store WHERE key = ?").get(key);
      if (!row) return sendJson(res, 200, { found: false });
      return sendJson(res, 200, { found: true, value: JSON.parse(row.value_json) });
    }

    if (pathname === "/__sqlite/kv" && req.method === "POST") {
      const body = await readBody(req);
      const key = String(body.key || "");
      db.prepare("INSERT OR REPLACE INTO kv_store (key, value_json, updated_at) VALUES (?, ?, ?)").run(
        key,
        JSON.stringify(body.value ?? null),
        new Date().toISOString()
      );
      return sendJson(res, 200, { ok: true });
    }

    // ---- Static Frontend Serving ----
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
  console.log(`Forecaster Terminal (Portable) ready at http://${HOST}:${PORT}`);
  console.log(`SQLite database: ${DB_PATH}`);
});
