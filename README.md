# Forecaster Terminal — Portable Zero-Auth Multi-Asset App

A standalone, portable financial research desktop application with zero login walls, zero subscriptions, zero cloud databases, and universal live **TradingView Advanced Charts** across Stocks, ETFs, Indices, Bonds & Yields, Forex, Crypto, and Futures/Commodities.

## Key Capabilities
- **Direct Launch:** Boots directly into the calm `#0B0E14` / `#12161F` TradingView multi-asset workspace with zero auth screens or marketing funnels.
- **Universal TradingView Charts:** Official TradingView Advanced Real-Time Chart (`autosize`, dark theme, 100+ indicators, drawing tools, symbol comparison) + **1 / 2 / 4 Multi-Chart Grid** layout toggle.
- **6 Market Categories + Any Custom Symbol (`Cmd+K`):** Pre-populated Stocks/ETFs, Indices, Bonds & Yields (`TVC:US10Y`, `EUREX:FGBL1!`, `CBOT:ZB1!`), Forex, Crypto, and Futures/Commodities—plus instant free-text loading for any unlisted TradingView symbol (e.g. `MIL:UCG`, `CME:6E1!`).
- **Contextual Progressive-Disclosure Tabs:**
  - `Chart`: Full-width TradingView Advanced Chart (1 / 2 / 4 layouts) + per-symbol SQLite notes.
  - `Technicals & Fundamentals`: TradingView Technical Analysis Gauge, Symbol Profile, Financials, and local **Fair Value Calculator** (DCF, EVA, Peter Lynch, Piotroski F-Score, Altman Z, Beneish M—auto-hidden for non-equities).
  - `Seasonality & COT`: Local 10/20/30-year detrended seasonality drag-window backtester + CFTC Commitment of Traders positioning with one-click CFTC.gov / CSV refresh.
  - `Market Pulse`: TradingView Global Market Overview, Stock/Crypto Heatmap, and Economic Calendar.
- **Portable SQLite Persistence (`./data/forecaster.db`):** Stores watchlists, custom unlisted symbols, grid layout preferences, per-symbol research notes, valuation overrides, and cached COT datasets locally next to the app binary.
- **Optional BYOK / Local Ollama AI Drawer (`Cmd+J`):** Works offline with citation-locked local filings out of the box, or connect local Ollama (`http://localhost:11434`) or your own OpenAI-compatible API key inside Settings.

## Portable Build & Run

```bash
# Run local unit tests
npm run test:quant

# Build standalone portable app (static export + ./data/forecaster.db + Tauri v2 binary when Cargo is installed)
npm run build:portable

# Launch the portable build
npm run start:portable
```

### Native Tauri v2 Desktop Executable (`.exe` / `.AppImage` / `.app`)
The complete Tauri v2 crate lives in `src-tauri/` configured with `tauri-plugin-sql` (SQLite) resolving `./data/forecaster.db` relative to `std::env::current_exe()`. On any machine with Rust/Cargo installed, `npm run build:portable` compiles and copies the standalone portable executable into `dist-portable/`.
