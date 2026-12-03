import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { DatabaseSync } from "node:sqlite";

test("Portable SQLite schema persists watchlist, notes, kv, Phase 1-6 tables, and FTS5 filings cleanly", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "forecaster-db-"));
  const dbPath = path.join(tmpDir, "forecaster.db");
  const db = new DatabaseSync(dbPath);

  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE watchlist (symbol TEXT PRIMARY KEY, label TEXT NOT NULL, category TEXT NOT NULL, added_at TEXT NOT NULL);
    CREATE TABLE notes (symbol TEXT PRIMARY KEY, content TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE kv_store (key TEXT PRIMARY KEY, value_json TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE calendar_notes (
      id TEXT PRIMARY KEY,
      event_date TEXT NOT NULL,
      symbol TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      reminder INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE saved_presets (
      id TEXT PRIMARY KEY,
      tool TEXT NOT NULL,
      name TEXT NOT NULL,
      config_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE qualitative_scores (
      symbol TEXT PRIMARY KEY,
      scores_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE kpi_segments (
      symbol TEXT PRIMARY KEY,
      segments_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE curated_insiders (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      company TEXT NOT NULL,
      symbol TEXT NOT NULL,
      focus TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );
    CREATE TABLE filings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      symbol TEXT NOT NULL,
      doc_title TEXT NOT NULL,
      paragraph_index INTEGER NOT NULL,
      citation_tag TEXT NOT NULL,
      speaker TEXT NOT NULL,
      content TEXT NOT NULL,
      uploaded_at TEXT NOT NULL
    );
    CREATE VIRTUAL TABLE filings_fts USING fts5(
      symbol, doc_title, citation_tag, speaker, content,
      content='filings', content_rowid='id'
    );
    CREATE TRIGGER filings_ai AFTER INSERT ON filings BEGIN
      INSERT INTO filings_fts(rowid, symbol, doc_title, citation_tag, speaker, content)
      VALUES (new.id, new.symbol, new.doc_title, new.citation_tag, new.speaker, new.content);
    END;
  `);

  const now = new Date().toISOString();
  db.prepare("INSERT INTO watchlist VALUES (?, ?, ?, ?)").run("MIL:UCG", "UniCredit", "stocks", now);
  db.prepare("INSERT INTO notes VALUES (?, ?, ?)").run("MIL:UCG", "European bank thesis", now);
  db.prepare("INSERT INTO kv_store VALUES (?, ?, ?)").run(
    "app_settings",
    JSON.stringify({ layoutMode: 4, activeSymbol: "MIL:UCG" }),
    now
  );
  db.prepare("INSERT INTO calendar_notes VALUES (?, ?, ?, ?, ?, ?, ?)").run(
    "cn_1",
    "2026-12-08",
    "NASDAQ:AAPL",
    "Pre-earnings margin check",
    "Verify Services GM > 74%",
    1,
    now
  );
  db.prepare("INSERT INTO saved_presets VALUES (?, ?, ?, ?, ?)").run(
    "pre_1",
    "seasonality",
    "Q4 Rally 10Y",
    JSON.stringify({ lookback: 10, detrend: true }),
    now
  );
  db.prepare("INSERT INTO qualitative_scores VALUES (?, ?, ?)").run(
    "NASDAQ:AAPL",
    JSON.stringify({ businessModel: 9, management: 8, competitiveAdvantage: 9, growthProspects: 7, financialHealth: 9 }),
    now
  );
  db.prepare("INSERT INTO kpi_segments VALUES (?, ?, ?)").run(
    "NASDAQ:AAPL",
    JSON.stringify({ segments: [{ name: "Services", revenueM: 102400 }] }),
    now
  );
  db.prepare("INSERT INTO curated_insiders VALUES (?, ?, ?, ?, ?, ?, ?)").run(
    "ins_1",
    "Lisa Su",
    "Chair & CEO",
    "AMD",
    "NASDAQ:AMD",
    "AI Data Center",
    now
  );
  db.prepare(
    "INSERT INTO filings (symbol, doc_title, paragraph_index, citation_tag, speaker, content, uploaded_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(
    "NASDAQ:AAPL",
    "AAPL_Q4_2026_Transcript.txt",
    1,
    "[AAPL_Q4_2026_Transcript.txt, ¶1]",
    "Tim Cook",
    "Services revenue reached an all-time quarterly record of $27.8 billion.",
    now
  );
  db.close();

  // Reopen fresh handle to verify durability and FTS5 retrieval on disk
  const db2 = new DatabaseSync(dbPath);
  const wl = db2.prepare("SELECT symbol FROM watchlist WHERE symbol = ?").get("MIL:UCG");
  const note = db2.prepare("SELECT content FROM notes WHERE symbol = ?").get("MIL:UCG");
  const kv = db2.prepare("SELECT value_json FROM kv_store WHERE key = ?").get("app_settings");
  const calNote = db2.prepare("SELECT title, reminder FROM calendar_notes WHERE id = ?").get("cn_1");
  const preset = db2.prepare("SELECT tool, name FROM saved_presets WHERE id = ?").get("pre_1");
  const qual = db2.prepare("SELECT scores_json FROM qualitative_scores WHERE symbol = ?").get("NASDAQ:AAPL");
  const kpi = db2.prepare("SELECT segments_json FROM kpi_segments WHERE symbol = ?").get("NASDAQ:AAPL");
  const curated = db2.prepare("SELECT name FROM curated_insiders WHERE id = ?").get("ins_1");
  const ftsHit = db2
    .prepare("SELECT citation_tag, content FROM filings_fts WHERE filings_fts MATCH 'Services AND record'")
    .get();
  db2.close();

  assert.equal(wl.symbol, "MIL:UCG");
  assert.equal(note.content, "European bank thesis");
  assert.equal(JSON.parse(kv.value_json).layoutMode, 4);
  assert.equal(calNote.title, "Pre-earnings margin check");
  assert.equal(calNote.reminder, 1);
  assert.equal(preset.tool, "seasonality");
  assert.equal(JSON.parse(qual.scores_json).businessModel, 9);
  assert.equal(JSON.parse(kpi.segments_json).segments[0].name, "Services");
  assert.equal(curated.name, "Lisa Su");
  assert.equal(ftsHit.citation_tag, "[AAPL_Q4_2026_Transcript.txt, ¶1]");

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test("Local DCF, EVA, Peter Lynch, and EV/Sales valuation invariants hold", () => {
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

  // EV/Sales check: Price=200, Shares=100 => MktCap=20000; Debt=2500, Cash=1500 => EV=21000; Revenue=3000 => EV/Sales=7.0x
  const mktCap = 200 * 100;
  const ev = mktCap + 2500 - 1500;
  const currentEvSales = ev / 3000;
  assert.equal(currentEvSales, 7.0);

  // Target EV/Sales = 8.0x => Target EV = 24000 => Equity Value = 24000 - 2500 + 1500 = 23000 => Fair Value = $230.00 (+15%)
  const targetEv = 8.0 * 3000;
  const evSalesFv = (targetEv - 2500 + 1500) / 100;
  const upsidePct = ((evSalesFv - 200) / 200) * 100;
  assert.equal(evSalesFv, 230.0);
  assert.equal(upsidePct, 15.0);
});

test("Value Generation: Net Buyback Yield, Dividend Yield, and Shareholders Yield math holds", () => {
  // Shares fell from 1000M to 960M => Net Buyback Yield = (1000 - 960) / 1000 = +4.0%
  const sharesPrior = 1000;
  const sharesCurr = 960;
  const netBuybackYieldPct = ((sharesPrior - sharesCurr) / sharesPrior) * 100;
  const dividendYieldPct = 1.25;
  const shareholdersYieldPct = netBuybackYieldPct + dividendYieldPct;

  assert.equal(Number(netBuybackYieldPct.toFixed(2)), 4.0);
  assert.equal(Number(shareholdersYieldPct.toFixed(2)), 5.25);

  // Dilutive company: shares grew from 500M to 525M => Net Buyback Yield = -5.0%
  const dilutiveYield = ((500 - 525) / 500) * 100;
  assert.equal(Number(dilutiveYield.toFixed(2)), -5.0);
});

test("Seasonality Monthly Performance Matrix & Daily Average invariants hold", () => {
  const sampleMonthReturns = [3.2, -1.4, 4.8, 2.0, 5.6]; // 4 positive out of 5 => 80% win rate
  const wins = sampleMonthReturns.filter((r) => r > 0).length;
  const winRatePct = (wins / sampleMonthReturns.length) * 100;
  const avgPct = sampleMonthReturns.reduce((a, b) => a + b, 0) / sampleMonthReturns.length;
  const sorted = [...sampleMonthReturns].sort((a, b) => a - b);
  const medianPct = sorted[Math.floor(sorted.length / 2)];

  assert.equal(winRatePct, 80);
  assert.ok(Math.abs(avgPct - 2.84) < 1e-9);
  assert.equal(medianPct, 3.2);

  // Daily average curve across 3 years of 4 trading days:
  const yearCurves = [
    [0, 1.0, 2.0, 3.0],
    [0, -1.0, 1.0, 2.0],
    [0, 0.5, 1.5, 4.0],
  ];
  const dailyAvg = yearCurves[0].map((_, d) =>
    Number((yearCurves.reduce((acc, yc) => acc + yc[d], 0) / yearCurves.length).toFixed(4))
  );
  assert.deepEqual(dailyAvg, [0, 0.1667, 1.5, 3]);
});

test("Synthetic COT crosses, Net % of Open Interest, and 52W COT Gap Index invariants hold", () => {
  // Synthetic EUR/GBP = EUR (6E1!) - GBP (6B1!)
  const eurNet = 42000;
  const gbpNet = -15000;
  const synthEurGbpNet = eurNet - gbpNet;
  assert.equal(synthEurGbpNet, 57000);

  // Synthetic Net % of combined Open Interest
  const eurOi = 600000;
  const gbpOi = 200000;
  const combinedOi = eurOi + gbpOi;
  const netPctOi = (synthEurGbpNet / combinedOi) * 100;
  assert.ok(Math.abs(netPctOi - 7.125) < 1e-9);

  // COT Gap = Group A (Commercials) - Group B (Large Specs), normalized over 52W window to [0, 100]
  const rawGaps = [-80000, -40000, 0, 60000, 120000];
  const minGap = Math.min(...rawGaps);
  const maxGap = Math.max(...rawGaps);
  const gapIndices = rawGaps.map((g) => Number((((g - minGap) / (maxGap - minGap)) * 100).toFixed(1)));
  assert.deepEqual(gapIndices, [0, 20, 40, 70, 100]);
  assert.ok(gapIndices.every((v) => v >= 0 && v <= 100));
});

test("Index Momentum Rankings (1D..5Y), Revenue Beat Rate, and CSV escaping hold", () => {
  // Momentum return formula: (P_end / P_start - 1) * 100
  const ret1y = ((240 / 200) - 1) * 100;
  const ret5y = ((240 / 120) - 1) * 100;
  assert.ok(Math.abs(ret1y - 20.0) < 1e-9);
  assert.ok(Math.abs(ret5y - 100.0) < 1e-9);

  // Revenue beat rate: 7 beats out of 8 quarters => 87.5%
  const revQuarters = [
    { actual: 94.9, est: 94.1 },
    { actual: 124.3, est: 123.5 },
    { actual: 95.4, est: 94.2 },
    { actual: 94.0, est: 89.5 },
    { actual: 102.4, est: 100.8 },
    { actual: 132.1, est: 130.0 },
    { actual: 98.2, est: 99.1 }, // miss
    { actual: 101.5, est: 99.8 },
  ];
  const beats = revQuarters.filter((q) => q.actual >= q.est).length;
  const beatRatePct = (beats / revQuarters.length) * 100;
  assert.equal(beatRatePct, 87.5);

  // CSV escaping safety check for commas and quotes
  const csvEscape = (v) => `"${String(v).replace(/"/g, '""')}"`;
  assert.equal(csvEscape('Apple, "Q4" Beat'), '"Apple, ""Q4"" Beat"');
});
