/**
 * Portable Local SQLite + FTS5 Persistence Layer.
 *
 * Resolution priority:
 *  1. Tauri v2 Native Rust SQLite (`rusqlite` bundled w/ FTS5 -> `<exe_dir>/data/forecaster.db`)
 *  2. Portable Node v24 SQLite Runner (`/__sqlite/*` -> `./data/forecaster.db`)
 *  3. Browser `localStorage` fallback
 */

import { DEFAULT_GRID_SYMBOLS, DEFAULT_WATCHLIST_SYMBOLS } from "./markets";

export type LayoutMode = 1 | 2 | 4;
export type AiProvider = "local" | "ollama" | "openai";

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

const LS_PREFIX = "forecaster_portable_v4_";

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

  // ---- Notes ----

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

  // ---- Local Filings & FTS5 Indexing (User Drag-and-Drop PDF/TXT + Seeded Transcripts) ----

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

    // Split imported text into clean citation-numbered paragraphs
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
