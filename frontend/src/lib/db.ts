/**
 * Portable Local SQLite Persistence Layer.
 *
 * Resolution priority:
 *  1. Tauri v2 Desktop Runtime (`@tauri-apps/plugin-sql` -> `sqlite:<exe_dir>/data/forecaster.db`)
 *  2. Portable Node v24 SQLite Runner (`/__sqlite/*` -> `./data/forecaster.db` via `node:sqlite`)
 *  3. Browser `localStorage` fallback (guarantees zero failures in pure static preview)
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

export type StorageBackendKind = "tauri-sqlite" | "portable-sqlite" | "browser-local";

interface TauriSqlDb {
  execute(query: string, bindValues?: unknown[]): Promise<unknown>;
  select<T>(query: string, bindValues?: unknown[]): Promise<T>;
}

const LS_PREFIX = "forecaster_portable_v3_";

class PortableSqliteStore {
  private backendKind: StorageBackendKind = "browser-local";
  private tauriDb: TauriSqlDb | null = null;
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private dbPathDisplay = "./data/forecaster.db";

  async init(): Promise<StorageBackendKind> {
    if (this.initialized) return this.backendKind;
    if (!this.initPromise) {
      this.initPromise = this._detectAndInit();
    }
    await this.initPromise;
    return this.backendKind;
  }

  getStorageInfo(): { kind: StorageBackendKind; label: string; path: string } {
    if (this.backendKind === "tauri-sqlite") {
      return {
        kind: "tauri-sqlite",
        label: "Tauri SQLite (Portable)",
        path: this.dbPathDisplay,
      };
    }
    if (this.backendKind === "portable-sqlite") {
      return {
        kind: "portable-sqlite",
        label: "Local SQLite (Portable)",
        path: this.dbPathDisplay,
      };
    }
    return {
      kind: "browser-local",
      label: "Local Storage (Static Preview)",
      path: "browser://localStorage",
    };
  }

  private async _detectAndInit(): Promise<void> {
    if (typeof window === "undefined") {
      this.initialized = true;
      return;
    }

    // 1. Try Tauri v2 native SQLite plugin
    const isTauri =
      typeof (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ !== "undefined";
    if (isTauri) {
      try {
        const [{ invoke }, sqlMod] = await Promise.all([
          import("@tauri-apps/api/core"),
          import("@tauri-apps/plugin-sql"),
        ]);
        const dbUrl = await invoke<string>("get_portable_db_url");
        const Database = sqlMod.default;
        const db = (await Database.load(dbUrl)) as unknown as TauriSqlDb;
        await this._ensureTauriSchema(db);
        this.tauriDb = db;
        this.dbPathDisplay = dbUrl.replace(/^sqlite:/, "");
        this.backendKind = "tauri-sqlite";
        this.initialized = true;
        return;
      } catch {
        // Fall through to portable bridge or localStorage
      }
    }

    // 2. Try Portable Node v24 SQLite bridge (`/__sqlite/health`)
    try {
      const res = await fetch("/__sqlite/health", { cache: "no-store" });
      if (res.ok) {
        const meta = (await res.json()) as { ok?: boolean; dbPath?: string };
        if (meta?.ok) {
          this.backendKind = "portable-sqlite";
          this.dbPathDisplay = meta.dbPath || "./data/forecaster.db";
          this.initialized = true;
          return;
        }
      }
    } catch {
      // Fall back to localStorage
    }

    // 3. Browser localStorage fallback
    this.backendKind = "browser-local";
    this.initialized = true;
  }

  private async _ensureTauriSchema(db: TauriSqlDb): Promise<void> {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS watchlist (
        symbol TEXT PRIMARY KEY,
        label TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'stocks',
        added_at TEXT NOT NULL
      )
    `);
    await db.execute(`
      CREATE TABLE IF NOT EXISTS notes (
        symbol TEXT PRIMARY KEY,
        content TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `);
    await db.execute(`
      CREATE TABLE IF NOT EXISTS kv_store (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `);
    const existing = await db.select<Array<{ cnt: number }>>(
      "SELECT COUNT(*) as cnt FROM watchlist"
    );
    if ((existing[0]?.cnt ?? 0) === 0) {
      const now = new Date().toISOString();
      for (const sym of DEFAULT_WATCHLIST_SYMBOLS) {
        await db.execute(
          "INSERT OR IGNORE INTO watchlist (symbol, label, category, added_at) VALUES (?, ?, ?, ?)",
          [sym, sym.split(":")[1] || sym, "stocks", now]
        );
      }
    }
  }

  // ---- Watchlist ----

  async getWatchlist(): Promise<WatchlistEntry[]> {
    await this.init();
    if (this.backendKind === "tauri-sqlite" && this.tauriDb) {
      const rows = await this.tauriDb.select<
        Array<{ symbol: string; label: string; category: string; added_at: string }>
      >("SELECT symbol, label, category, added_at FROM watchlist ORDER BY added_at ASC");
      return rows.map((r) => ({
        symbol: r.symbol,
        label: r.label,
        category: r.category,
        addedAt: r.added_at,
      }));
    }
    if (this.backendKind === "portable-sqlite") {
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
    const list = await this.getWatchlist();
    const exists = list.some((item) => item.symbol === upper);
    const now = new Date().toISOString();

    if (this.backendKind === "tauri-sqlite" && this.tauriDb) {
      if (exists) {
        await this.tauriDb.execute("DELETE FROM watchlist WHERE symbol = ?", [upper]);
      } else {
        await this.tauriDb.execute(
          "INSERT OR REPLACE INTO watchlist (symbol, label, category, added_at) VALUES (?, ?, ?, ?)",
          [upper, label || upper.split(":")[1] || upper, category, now]
        );
      }
      return this.getWatchlist();
    }

    if (this.backendKind === "portable-sqlite") {
      const res = await fetch("/__sqlite/watchlist/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symbol: upper,
          label: label || upper.split(":")[1] || upper,
          category,
        }),
      });
      if (res.ok) return (await res.json()) as WatchlistEntry[];
    }

    const next = exists
      ? list.filter((i) => i.symbol !== upper)
      : [...list, { symbol: upper, label: label || upper.split(":")[1] || upper, category, addedAt: now }];
    this._lsSet("watchlist", next);
    return next;
  }

  // ---- Per-Symbol Local Research Notes ----

  async getNote(symbol: string): Promise<string> {
    await this.init();
    const upper = symbol.trim().toUpperCase();
    if (this.backendKind === "tauri-sqlite" && this.tauriDb) {
      const rows = await this.tauriDb.select<Array<{ content: string }>>(
        "SELECT content FROM notes WHERE symbol = ?",
        [upper]
      );
      return rows[0]?.content ?? "";
    }
    if (this.backendKind === "portable-sqlite") {
      const res = await fetch(`/__sqlite/notes?symbol=${encodeURIComponent(upper)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const d = (await res.json()) as { content?: string };
        return d.content ?? "";
      }
    }
    const map = this._lsGet<Record<string, string>>("notes", {});
    return map[upper] ?? "";
  }

  async saveNote(symbol: string, content: string): Promise<void> {
    await this.init();
    const upper = symbol.trim().toUpperCase();
    const now = new Date().toISOString();
    if (this.backendKind === "tauri-sqlite" && this.tauriDb) {
      await this.tauriDb.execute(
        "INSERT OR REPLACE INTO notes (symbol, content, updated_at) VALUES (?, ?, ?)",
        [upper, content, now]
      );
      return;
    }
    if (this.backendKind === "portable-sqlite") {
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

  // ---- Generic KV (Settings, Valuation Overrides, COT Cache) ----

  async getKv<T>(key: string, fallback: T): Promise<T> {
    await this.init();
    if (this.backendKind === "tauri-sqlite" && this.tauriDb) {
      const rows = await this.tauriDb.select<Array<{ value_json: string }>>(
        "SELECT value_json FROM kv_store WHERE key = ?",
        [key]
      );
      if (rows[0]?.value_json) {
        try {
          return JSON.parse(rows[0].value_json) as T;
        } catch {
          return fallback;
        }
      }
      return fallback;
    }
    if (this.backendKind === "portable-sqlite") {
      const res = await fetch(`/__sqlite/kv?key=${encodeURIComponent(key)}`, {
        cache: "no-store",
      });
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
    const now = new Date().toISOString();
    if (this.backendKind === "tauri-sqlite" && this.tauriDb) {
      await this.tauriDb.execute(
        "INSERT OR REPLACE INTO kv_store (key, value_json, updated_at) VALUES (?, ?, ?)",
        [key, JSON.stringify(value), now]
      );
      return;
    }
    if (this.backendKind === "portable-sqlite") {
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

  private _lsGet<T>(key: string, fallback: T): T {
    if (typeof window === "undefined") return fallback;
    try {
      const raw = window.localStorage.getItem(LS_PREFIX + key);
      if (!raw) return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  private _lsSet<T>(key: string, value: T): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
    } catch {
      // ignore storage quota errors
    }
  }
}

export const localDb = new PortableSqliteStore();
