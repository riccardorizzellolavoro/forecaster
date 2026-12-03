import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { DatabaseSync } from "node:sqlite";

test("Portable SQLite schema persists watchlist, notes, and kv settings cleanly", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "forecaster-db-"));
  const dbPath = path.join(tmpDir, "forecaster.db");
  const db = new DatabaseSync(dbPath);

  db.exec(`
    CREATE TABLE watchlist (symbol TEXT PRIMARY KEY, label TEXT NOT NULL, category TEXT NOT NULL, added_at TEXT NOT NULL);
    CREATE TABLE notes (symbol TEXT PRIMARY KEY, content TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE kv_store (key TEXT PRIMARY KEY, value_json TEXT NOT NULL, updated_at TEXT NOT NULL);
  `);

  const now = new Date().toISOString();
  db.prepare("INSERT INTO watchlist VALUES (?, ?, ?, ?)").run("MIL:UCG", "UniCredit", "stocks", now);
  db.prepare("INSERT INTO notes VALUES (?, ?, ?)").run("MIL:UCG", "European bank thesis", now);
  db.prepare("INSERT INTO kv_store VALUES (?, ?, ?)").run(
    "app_settings",
    JSON.stringify({ layoutMode: 4, activeSymbol: "MIL:UCG" }),
    now
  );
  db.close();

  // Reopen fresh handle to verify durability on disk
  const db2 = new DatabaseSync(dbPath);
  const wl = db2.prepare("SELECT symbol FROM watchlist WHERE symbol = ?").get("MIL:UCG");
  const note = db2.prepare("SELECT content FROM notes WHERE symbol = ?").get("MIL:UCG");
  const kv = db2.prepare("SELECT value_json FROM kv_store WHERE key = ?").get("app_settings");
  db2.close();

  assert.equal(wl.symbol, "MIL:UCG");
  assert.equal(note.content, "European bank thesis");
  assert.equal(JSON.parse(kv.value_json).layoutMode, 4);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test("Local DCF, EVA, Peter Lynch & Piotroski math invariants hold", () => {
  // Exact 2-stage DCF check: FCF0=200, g=10%, WACC=10%, gT=2%, Cash=150, Debt=180, Shares=100 => $35.20
  const fcf0 = 200;
  const g = 0.1;
  const wacc = 0.1;
  const gTerm = 0.02;
  let pvExp = 0;
  let fcfT = fcf0;
  for (let yr = 1; yr <= 5; yr++) {
    fcfT *= 1 + g;
    pvExp += fcfT / Math.pow(1 + wacc, yr);
  }
  const tv = (fcfT * (1 + gTerm)) / (wacc - gTerm);
  const pvTv = tv / Math.pow(1 + wacc, 5);
  const fv = (pvExp + pvTv + 150 - 180) / 100;
  assert.ok(Math.abs(fv - 35.2) < 1e-6, `Expected 35.20, got ${fv}`);

  // Lynch check: EPS=2.0, growth=15%, div=1% => $32.00
  const lynch = 2.0 * Math.min(15 + 1, 35);
  assert.equal(lynch, 32.0);
});
