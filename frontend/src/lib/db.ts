/**
 * Portable Local SQLite + FTS5 Persistence Layer.
 *
 * Resolution priority (Triple-Fallback Parity):
 *  1. Tauri v2 Native Rust SQLite (`rusqlite` bundled w/ FTS5 -> `<exe_dir>/data/forecaster.db`)
 *  2. Portable Node v24 SQLite Runner (`/__sqlite/*` -> `./data/forecaster.db`)
 *  3. Browser `localStorage` fallback
 */

import { DEFAULT_GRID_SYMBOLS, DEFAULT_WATCHLIST_SYMBOLS } from "./markets";

export type LayoutMode = 1 | 2 | 4;
export type AiProvider = "local" | "ollama" | "openai";
export type PresetToolId = "seasonality" | "screener" | "cot" | "mood";

export interface WatchlistEntry {
  symbol: string;
  label: string;
  category: string;
  addedAt: string;
}

export interface AppSettings {
  activeSymbol: string;
  layoutMode: LayoutMode;
  gridSymbols: string[];
  aiProvider: AiProvider;
  ollamaUrl: string;
  ollamaModel: string;
  openaiBaseUrl: string;
  openaiModel: string;
  apiKey: string;
}

export interface ValuationOverride {
  enabledModels: string[];
  waccPct?: number;
  fcfGrowth5yPct?: number;
  terminalGrowthPct?: number;
  targetEvSales?: number;
}

export interface StoredFilingParagraph {
  id: string;
  symbol: string;
  docLabel: string;
  paragraphNum: number;
  citationTag: string;
  speaker: string;
  sectionTitle: string;
  content: string;
}

export interface CalendarNoteEntry {
  date: string;
  content: string;
  updatedAt: string;
}

export interface SavedPresetEntry {
  id: string;
  tool: PresetToolId;
  name: string;
  configJson: string;
  updatedAt: string;
}

export interface CuratedInsiderEntry {
  id: string;
  personName: string;
  roleLabel: string;
  focusSymbols: string;
  addedAt: string;
}

export interface QualitativeScoreData {
  brandPower: number; // 1..10
  pricingPower: number; // 1..10
  competitiveMoat: number; // 1..10
  managementQuality: number; // 1..10
  switchingCosts: number; // 1..10
  notes?: string;
}

export interface PortablePathsInfo {
  kind: "tauri-sqlite" | "portable-sqlite" | "browser-local";
  label: string;
  dbPath: string;
  filingsDir: string;
  webview2Dir: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  activeSymbol: "NASDAQ:AAPL",
  layoutMode: 1,
  gridSymbols: [...DEFAULT_GRID_SYMBOLS],
  aiProvider: "local",
  ollamaUrl: "http://localhost:11434",
  ollamaModel: "llama3.2",
  openaiBaseUrl: "https://api.openai.com/v1",
  openaiModel: "gpt-4o-mini",
  apiKey: "",
};

const DEFAULT_CALENDAR_NOTES: CalendarNoteEntry[] = [
  {
    date: "2026-12-10",
    content: "NVDA AMC: Watch Blackwell Ultra rack margin commentary & hyperscaler capex visibility.",
    updatedAt: "2026-12-03T00:00:00Z",
  },
  {
    date: "2026-12-14",
    content: "AAPL & AMD AMC: Review Services GM trend + MI350X datacenter guide before sizing.",
    updatedAt: "2026-12-03T00:00:00Z",
  },
  {
    date: "2026-12-16",
    content: "MSFT AMC & Ex-Div: Check Azure AI depreciation drag vs RPO growth.",
    updatedAt: "2026-12-03T00:00:00Z",
  },
];

const DEFAULT_PRESETS: SavedPresetEntry[] = [
  {
    id: "preset-seas-santa",
    tool: "seasonality",
    name: "Santa Rally (Nov 15 – Dec 31)",
    configJson: JSON.stringify({ startDoy: 319, endDoy: 365, horizon: 20, showDailyAvg: true }),
    updatedAt: "2026-12-03T00:00:00Z",
  },
  {
    id: "preset-scr-undervalued",
    tool: "screener",
    name: "Undervalued Rule of 40",
    configJson: JSON.stringify({ mode: "valuation", minUpside: "10", minRuleOf40: "40", minPiotroski: "7", category: "stocks" }),
    updatedAt: "2026-12-03T00:00:00Z",
  },
  {
    id: "preset-cot-gold-gap",
    tool: "cot",
    name: "Gold Disaggregated Gap",
    configJson: JSON.stringify({ cotCode: "GC1!", cotView: "gap", groupMode: "disaggregated", gapGroupA: "producers", gapGroupB: "managed_money" }),
    updatedAt: "2026-12-03T00:00:00Z",
  },
  {
    id: "preset-mood-sub",
    tool: "mood",
    name: "MMM + 3 Sub-Indicators",
    configJson: JSON.stringify({ showSubIndicators: true }),
    updatedAt: "2026-12-03T00:00:00Z",
  },
];

const DEFAULT_CURATED_INSIDERS: CuratedInsiderEntry[] = [
  { id: "cur-1", personName: "Jamie Dimon", roleLabel: "Chairman & CEO · JPMorgan Chase", focusSymbols: "NYSE:JPM", addedAt: "2026-12-03T00:00:00Z" },
  { id: "cur-2", personName: "Lisa Su", roleLabel: "Chair & CEO · AMD", focusSymbols: "NASDAQ:AMD", addedAt: "2026-12-03T00:00:00Z" },
  { id: "cur-3", personName: "Greg Abel", roleLabel: "Vice Chairman · Berkshire Hathaway", focusSymbols: "NYSE:BRK.B", addedAt: "2026-12-03T00:00:00Z" },
  { id: "cur-4", personName: "Rep. Nancy Pelosi", roleLabel: "US House (D-CA) · Tech Options", focusSymbols: "NASDAQ:NVDA,NASDAQ:MSFT", addedAt: "2026-12-03T00:00:00Z" },
  { id: "cur-5", personName: "Arthur Levinson", roleLabel: "Chair of Board · Apple Inc.", focusSymbols: "NASDAQ:AAPL", addedAt: "2026-12-03T00:00:00Z" },
];

const LS_PREFIX = "forecaster_portable_v5_";

type InvokeFn = <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;

class PortableSqliteStore {
  private kind: "tauri-sqlite" | "portable-sqlite" | "browser-local" = "browser-local";
  private invokeFn: InvokeFn | null = null;
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private paths: PortablePathsInfo = {
    kind: "browser-local",
    label: "Local Storage (Preview)",
    dbPath: "./data/forecaster.db",
    filingsDir: "./data/filings",
    webview2Dir: "./data/webview2",
  };

  async init(): Promise<void> {
    if (this.initialized) return;
    if (!this.initPromise) {
      this.initPromise = this._detect();
    }
    await this.initPromise;
  }

  getStorageInfo(): PortablePathsInfo {
    return this.paths;
  }

  private async _detect(): Promise<void> {
    if (typeof window === "undefined") {
      this.initialized = true;
      return;
    }

    const isTauri =
      typeof (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ !== "undefined";
    if (isTauri) {
      try {
        const core = await import("@tauri-apps/api/core");
        this.invokeFn = core.invoke as InvokeFn;
        const info = await this.invokeFn<{
          dbPath: string;
          filingsDir: string;
          webview2Dir: string;
        }>("db_init_info");
        this.kind = "tauri-sqlite";
        this.paths = {
          kind: "tauri-sqlite",
          label: "Embedded Portable SQLite + FTS5 (Tauri)",
          dbPath: info.dbPath,
          filingsDir: info.filingsDir,
          webview2Dir: info.webview2Dir,
        };
        this.initialized = true;
        return;
      } catch {
        // fall through
      }
    }

    try {
      const res = await fetch("/__sqlite/health", { cache: "no-store" });
      if (res.ok) {
        const meta = (await res.json()) as {
          ok?: boolean;
          dbPath?: string;
          filingsDir?: string;
        };
        if (meta?.ok) {
          this.kind = "portable-sqlite";
          this.paths = {
            kind: "portable-sqlite",
            label: "Embedded Portable SQLite + FTS5",
            dbPath: meta.dbPath || "./data/forecaster.db",
            filingsDir: meta.filingsDir || "./data/filings",
            webview2Dir: "./data/webview2",
          };
          this.initialized = true;
          return;
        }
      }
    } catch {
      // fall through
    }

    this.kind = "browser-local";
    this.initialized = true;
  }

  // ---- Watchlist ----

  async getWatchlist(): Promise<WatchlistEntry[]> {
    await this.init();
    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      return this.invokeFn<WatchlistEntry[]>("db_get_watchlist");
    }
    if (this.kind === "portable-sqlite") {
      const res = await fetch("/__sqlite/watchlist", { cache: "no-store" });
      if (res.ok) return (await res.json()) as WatchlistEntry[];
    }
    return this._lsGet<WatchlistEntry[]>(
      "watchlist",
      DEFAULT_WATCHLIST_SYMBOLS.map((sym) => ({
        symbol: sym,
        label: sym.split(":")[1] || sym,
        category: "stocks",
        addedAt: "2026-12-01T00:00:00.000Z",
      }))
    );
  }

  async toggleWatchlist(
    symbol: string,
    label?: string,
    category = "stocks"
  ): Promise<WatchlistEntry[]> {
    await this.init();
    const upper = symbol.trim().toUpperCase();
    const cleanLabel = label || upper.split(":")[1] || upper;

    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      return this.invokeFn<WatchlistEntry[]>("db_toggle_watchlist", {
        symbol: upper,
        label: cleanLabel,
        category,
      });
    }
    if (this.kind === "portable-sqlite") {
      const res = await fetch("/__sqlite/watchlist/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol: upper, label: cleanLabel, category }),
      });
      if (res.ok) return (await res.json()) as WatchlistEntry[];
    }

    const list = await this.getWatchlist();
    const exists = list.some((i) => i.symbol === upper);
    const next = exists
      ? list.filter((i) => i.symbol !== upper)
      : [...list, { symbol: upper, label: cleanLabel, category, addedAt: new Date().toISOString() }];
    this._lsSet("watchlist", next);
    return next;
  }

  // ---- Per-Symbol Notes ----

  async getNote(symbol: string): Promise<string> {
    await this.init();
    const upper = symbol.trim().toUpperCase();
    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      return this.invokeFn<string>("db_get_note", { symbol: upper });
    }
    if (this.kind === "portable-sqlite") {
      const res = await fetch(`/__sqlite/notes?symbol=${encodeURIComponent(upper)}`, { cache: "no-store" });
      if (res.ok) {
        const d = (await res.json()) as { content?: string };
        return d.content ?? "";
      }
    }
    return this._lsGet<Record<string, string>>("notes", {})[upper] ?? "";
  }

  async saveNote(symbol: string, content: string): Promise<void> {
    await this.init();
    const upper = symbol.trim().toUpperCase();
    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      await this.invokeFn("db_save_note", { symbol: upper, content });
      return;
    }
    if (this.kind === "portable-sqlite") {
      await fetch("/__sqlite/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol: upper, content }),
      });
      return;
    }
    const map = this._lsGet<Record<string, string>>("notes", {});
    map[upper] = content;
    this._lsSet("notes", map);
  }

  // ---- Key-Value (Settings, Valuation Overrides, COT Cache) ----

  async getKv<T>(key: string, fallback: T): Promise<T> {
    await this.init();
    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      const raw = await this.invokeFn<string | null>("db_get_kv", { key });
      if (raw) {
        try {
          return JSON.parse(raw) as T;
        } catch {
          return fallback;
        }
      }
      return fallback;
    }
    if (this.kind === "portable-sqlite") {
      const res = await fetch(`/__sqlite/kv?key=${encodeURIComponent(key)}`, { cache: "no-store" });
      if (res.ok) {
        const d = (await res.json()) as { found?: boolean; value?: T };
        if (d.found && d.value !== undefined) return d.value;
      }
      return fallback;
    }
    return this._lsGet<T>(`kv_${key}`, fallback);
  }

  async setKv<T>(key: string, value: T): Promise<void> {
    await this.init();
    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      await this.invokeFn("db_set_kv", { key, valueJson: JSON.stringify(value) });
      return;
    }
    if (this.kind === "portable-sqlite") {
      await fetch("/__sqlite/kv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, value }),
      });
      return;
    }
    this._lsSet(`kv_${key}`, value);
  }

  async getSettings(): Promise<AppSettings> {
    const stored = await this.getKv<Partial<AppSettings>>("app_settings", {});
    return {
      ...DEFAULT_SETTINGS,
      ...stored,
      gridSymbols:
        Array.isArray(stored.gridSymbols) && stored.gridSymbols.length === 4
          ? stored.gridSymbols
          : [...DEFAULT_GRID_SYMBOLS],
    };
  }

  async saveSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
    const current = await this.getSettings();
    const next: AppSettings = { ...current, ...partial };
    await this.setKv("app_settings", next);
    return next;
  }

  async getValuationOverride(symbol: string): Promise<ValuationOverride | null> {
    return this.getKv<ValuationOverride | null>(`val_override_${symbol.toUpperCase()}`, null);
  }

  async saveValuationOverride(symbol: string, override: ValuationOverride): Promise<void> {
    await this.setKv(`val_override_${symbol.toUpperCase()}`, override);
  }

  // ---- Local Filings & FTS5 Indexing ----

  async getUserFilings(symbol: string): Promise<StoredFilingParagraph[]> {
    await this.init();
    const upper = symbol.trim().toUpperCase();
    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      return this.invokeFn<StoredFilingParagraph[]>("db_get_filings", { symbol: upper });
    }
    if (this.kind === "portable-sqlite") {
      const res = await fetch(`/__sqlite/filings?symbol=${encodeURIComponent(upper)}`, {
        cache: "no-store",
      });
      if (res.ok) return (await res.json()) as StoredFilingParagraph[];
    }
    return this._lsGet<StoredFilingParagraph[]>(`filings_${upper}`, []);
  }

  async importFilingDocument(
    symbol: string,
    fileName: string,
    rawText: string
  ): Promise<StoredFilingParagraph[]> {
    await this.init();
    const upper = symbol.trim().toUpperCase();
    const cleanLabel = fileName.replace(/\.(txt|md|pdf)$/i, "").slice(0, 32);

    const chunks = rawText
      .replace(/\r\n/g, "\n")
      .split(/\n{2,}/)
      .map((s) => s.replace(/\s+/g, " ").trim())
      .filter((s) => s.length >= 24)
      .slice(0, 40);

    const paragraphs: StoredFilingParagraph[] = (chunks.length > 0 ? chunks : [rawText.trim().slice(0, 1200)]).map(
      (content, idx) => ({
        id: `${upper}_${cleanLabel.replace(/[^a-z0-9]/gi, "_")}_p${idx + 1}`,
        symbol: upper,
        docLabel: cleanLabel,
        paragraphNum: idx + 1,
        citationTag: `[${cleanLabel}, ¶${idx + 1}]`,
        speaker: "Imported Filing",
        sectionTitle: `${cleanLabel} · Passage ${idx + 1}`,
        content,
      })
    );

    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      await this.invokeFn("db_import_filing", {
        symbol: upper,
        fileName,
        rawText,
        paragraphs,
      });
      return this.getUserFilings(upper);
    }

    if (this.kind === "portable-sqlite") {
      const res = await fetch("/__sqlite/filings/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol: upper, fileName, rawText, paragraphs }),
      });
      if (res.ok) return (await res.json()) as StoredFilingParagraph[];
    }

    const existing = await this.getUserFilings(upper);
    const merged = [...paragraphs, ...existing.filter((e) => e.docLabel !== cleanLabel)];
    this._lsSet(`filings_${upper}`, merged);
    return merged;
  }

  async searchFilingsFts(symbol: string, query: string): Promise<StoredFilingParagraph[] | null> {
    await this.init();
    const upper = symbol.trim().toUpperCase();
    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      try {
        return await this.invokeFn<StoredFilingParagraph[]>("db_search_filings_fts", {
          symbol: upper,
          query,
        });
      } catch {
        return null;
      }
    }
    if (this.kind === "portable-sqlite") {
      try {
        const res = await fetch(
          `/__sqlite/filings/search?symbol=${encodeURIComponent(upper)}&q=${encodeURIComponent(query)}`,
          { cache: "no-store" }
        );
        if (res.ok) return (await res.json()) as StoredFilingParagraph[];
      } catch {
        return null;
      }
    }
    return null;
  }

  // ---- Personal Calendar Date Notes ----

  async getCalendarNotes(): Promise<CalendarNoteEntry[]> {
    await this.init();
    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      return this.invokeFn<CalendarNoteEntry[]>("db_get_calendar_notes");
    }
    if (this.kind === "portable-sqlite") {
      const res = await fetch("/__sqlite/calendar-notes", { cache: "no-store" });
      if (res.ok) return (await res.json()) as CalendarNoteEntry[];
    }
    return this._lsGet<CalendarNoteEntry[]>("calendar_notes", DEFAULT_CALENDAR_NOTES);
  }

  async saveCalendarNote(date: string, content: string): Promise<CalendarNoteEntry[]> {
    await this.init();
    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      return this.invokeFn<CalendarNoteEntry[]>("db_save_calendar_note", { date, content });
    }
    if (this.kind === "portable-sqlite") {
      const res = await fetch("/__sqlite/calendar-notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, content }),
      });
      if (res.ok) return (await res.json()) as CalendarNoteEntry[];
    }
    const list = await this.getCalendarNotes();
    const trimmed = content.trim();
    const next = trimmed
      ? [
          ...list.filter((n) => n.date !== date),
          { date, content: trimmed, updatedAt: new Date().toISOString() },
        ].sort((a, b) => a.date.localeCompare(b.date))
      : list.filter((n) => n.date !== date);
    this._lsSet("calendar_notes", next);
    return next;
  }

  async deleteCalendarNote(date: string): Promise<CalendarNoteEntry[]> {
    await this.init();
    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      return this.invokeFn<CalendarNoteEntry[]>("db_delete_calendar_note", { date });
    }
    if (this.kind === "portable-sqlite") {
      const res = await fetch(`/__sqlite/calendar-notes?date=${encodeURIComponent(date)}`, {
        method: "DELETE",
      });
      if (res.ok) return (await res.json()) as CalendarNoteEntry[];
    }
    const list = await this.getCalendarNotes();
    const next = list.filter((n) => n.date !== date);
    this._lsSet("calendar_notes", next);
    return next;
  }

  // ---- Saved Tool Presets / Favourites ----

  async getPresets(tool?: PresetToolId): Promise<SavedPresetEntry[]> {
    await this.init();
    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      return this.invokeFn<SavedPresetEntry[]>("db_get_presets", { tool: tool ?? null });
    }
    if (this.kind === "portable-sqlite") {
      const url = tool ? `/__sqlite/presets?tool=${encodeURIComponent(tool)}` : "/__sqlite/presets";
      const res = await fetch(url, { cache: "no-store" });
      if (res.ok) return (await res.json()) as SavedPresetEntry[];
    }
    const all = this._lsGet<SavedPresetEntry[]>("saved_presets", DEFAULT_PRESETS);
    return tool ? all.filter((p) => p.tool === tool) : all;
  }

  async savePreset(
    tool: PresetToolId,
    name: string,
    config: Record<string, unknown>,
    id?: string
  ): Promise<SavedPresetEntry[]> {
    await this.init();
    const presetId = id || `preset-${tool}-${Date.now()}`;
    const configJson = JSON.stringify(config);
    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      return this.invokeFn<SavedPresetEntry[]>("db_save_preset", {
        id: presetId,
        tool,
        name,
        configJson,
      });
    }
    if (this.kind === "portable-sqlite") {
      const res = await fetch("/__sqlite/presets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: presetId, tool, name, configJson }),
      });
      if (res.ok) return (await res.json()) as SavedPresetEntry[];
    }
    const all = this._lsGet<SavedPresetEntry[]>("saved_presets", DEFAULT_PRESETS);
    const nextAll: SavedPresetEntry[] = [
      { id: presetId, tool, name, configJson, updatedAt: new Date().toISOString() },
      ...all.filter((p) => p.id !== presetId),
    ];
    this._lsSet("saved_presets", nextAll);
    return nextAll.filter((p) => p.tool === tool);
  }

  async deletePreset(id: string, tool: PresetToolId): Promise<SavedPresetEntry[]> {
    await this.init();
    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      return this.invokeFn<SavedPresetEntry[]>("db_delete_preset", { id, tool });
    }
    if (this.kind === "portable-sqlite") {
      const res = await fetch(
        `/__sqlite/presets?id=${encodeURIComponent(id)}&tool=${encodeURIComponent(tool)}`,
        { method: "DELETE" }
      );
      if (res.ok) return (await res.json()) as SavedPresetEntry[];
    }
    const all = this._lsGet<SavedPresetEntry[]>("saved_presets", DEFAULT_PRESETS);
    const nextAll = all.filter((p) => p.id !== id);
    this._lsSet("saved_presets", nextAll);
    return nextAll.filter((p) => p.tool === tool);
  }

  // ---- Qualitative Scoreboard ----

  async getQualitativeScore(symbol: string): Promise<QualitativeScoreData | null> {
    await this.init();
    const upper = symbol.trim().toUpperCase();
    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      const raw = await this.invokeFn<string | null>("db_get_qualitative_score", { symbol: upper });
      if (raw) {
        try {
          return JSON.parse(raw) as QualitativeScoreData;
        } catch {
          return null;
        }
      }
      return null;
    }
    if (this.kind === "portable-sqlite") {
      const res = await fetch(`/__sqlite/qualitative?symbol=${encodeURIComponent(upper)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const d = (await res.json()) as { found?: boolean; value?: QualitativeScoreData };
        if (d.found && d.value) return d.value;
      }
      return null;
    }
    return this._lsGet<QualitativeScoreData | null>(`qual_${upper}`, null);
  }

  async saveQualitativeScore(symbol: string, scores: QualitativeScoreData): Promise<void> {
    await this.init();
    const upper = symbol.trim().toUpperCase();
    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      await this.invokeFn("db_save_qualitative_score", {
        symbol: upper,
        scoresJson: JSON.stringify(scores),
      });
      return;
    }
    if (this.kind === "portable-sqlite") {
      await fetch("/__sqlite/qualitative", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol: upper, scores }),
      });
      return;
    }
    this._lsSet(`qual_${upper}`, scores);
  }

  // ---- KPI Segments Override (User JSON/CSV Import) ----

  async getKpiSegments<T>(symbol: string): Promise<T | null> {
    await this.init();
    const upper = symbol.trim().toUpperCase();
    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      const raw = await this.invokeFn<string | null>("db_get_kpi_segments", { symbol: upper });
      if (raw) {
        try {
          return JSON.parse(raw) as T;
        } catch {
          return null;
        }
      }
      return null;
    }
    if (this.kind === "portable-sqlite") {
      const res = await fetch(`/__sqlite/kpi-segments?symbol=${encodeURIComponent(upper)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const d = (await res.json()) as { found?: boolean; value?: T };
        if (d.found && d.value) return d.value;
      }
      return null;
    }
    return this._lsGet<T | null>(`kpi_seg_${upper}`, null);
  }

  async saveKpiSegments<T>(symbol: string, payload: T): Promise<void> {
    await this.init();
    const upper = symbol.trim().toUpperCase();
    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      await this.invokeFn("db_save_kpi_segments", {
        symbol: upper,
        payloadJson: JSON.stringify(payload),
      });
      return;
    }
    if (this.kind === "portable-sqlite") {
      await fetch("/__sqlite/kpi-segments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol: upper, payload }),
      });
      return;
    }
    this._lsSet(`kpi_seg_${upper}`, payload);
  }

  // ---- Curated Notable Insiders ----

  async getCuratedInsiders(): Promise<CuratedInsiderEntry[]> {
    await this.init();
    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      return this.invokeFn<CuratedInsiderEntry[]>("db_get_curated_insiders");
    }
    if (this.kind === "portable-sqlite") {
      const res = await fetch("/__sqlite/curated-insiders", { cache: "no-store" });
      if (res.ok) return (await res.json()) as CuratedInsiderEntry[];
    }
    return this._lsGet<CuratedInsiderEntry[]>("curated_insiders", DEFAULT_CURATED_INSIDERS);
  }

  async saveCuratedInsider(
    personName: string,
    roleLabel: string,
    focusSymbols: string
  ): Promise<CuratedInsiderEntry[]> {
    await this.init();
    const id = `cur-${Date.now()}`;
    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      return this.invokeFn<CuratedInsiderEntry[]>("db_save_curated_insider", {
        id,
        personName,
        roleLabel,
        focusSymbols,
      });
    }
    if (this.kind === "portable-sqlite") {
      const res = await fetch("/__sqlite/curated-insiders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, personName, roleLabel, focusSymbols }),
      });
      if (res.ok) return (await res.json()) as CuratedInsiderEntry[];
    }
    const list = await this.getCuratedInsiders();
    const next: CuratedInsiderEntry[] = [
      ...list,
      { id, personName, roleLabel, focusSymbols, addedAt: new Date().toISOString() },
    ];
    this._lsSet("curated_insiders", next);
    return next;
  }

  async deleteCuratedInsider(id: string): Promise<CuratedInsiderEntry[]> {
    await this.init();
    if (this.kind === "tauri-sqlite" && this.invokeFn) {
      return this.invokeFn<CuratedInsiderEntry[]>("db_delete_curated_insider", { id });
    }
    if (this.kind === "portable-sqlite") {
      const res = await fetch(`/__sqlite/curated-insiders?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) return (await res.json()) as CuratedInsiderEntry[];
    }
    const list = await this.getCuratedInsiders();
    const next = list.filter((i) => i.id !== id);
    this._lsSet("curated_insiders", next);
    return next;
  }

  private _lsGet<T>(key: string, fallback: T): T {
    if (typeof window === "undefined") return fallback;
    try {
      const raw = window.localStorage.getItem(LS_PREFIX + key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }

  private _lsSet<T>(key: string, value: T): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
    } catch {
      // ignore
    }
  }
}

export const localDb = new PortableSqliteStore();
