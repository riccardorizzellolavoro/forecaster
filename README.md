# Forecaster Terminal — Full-Stack Financial Intelligence SaaS & Funnel

A full-stack financial research terminal and high-conversion event funnel inspired by **Forecaster.biz**. Combines deterministic multi-model valuation, 30-year detrended seasonality, CFTC Commitment of Traders (COT) & SEC Form 4 / US Congress smart-money tracking, and a zero-hallucination citation-locked AI financial analyst.

## Architecture

- **Frontend (`frontend/`)**: Next.js 15 (App Router, TypeScript, Tailwind CSS v4, Lucide Icons), TradingView `lightweight-charts` v5 for OHLC/Volume candlesticks, and `echarts` for valuation gauges, 10Y/20Y/30Y detrended seasonality curves with drag-to-select brush windows, and COT positioning overlays.
- **Backend & Quant Engine (`backend/`)**: FastAPI (Python 3.12+) powered by `pandas`, `numpy`, and `pydantic` with deterministic unit-tested financial engines (`DCF`, `EVA`, `Peter Lynch`, `Piotroski F-Score`, `Altman Z-Score`, `Beneish M-Score`, 30Y detrended seasonality, COT 52-week percentiles, Multi-Asset Screener, and strict citation-locked RAG).
- **Database Schema (`database/schema.sql` & `docker-compose.yml`)**: PostgreSQL 16 with `TimescaleDB` hypertables (`ohlcv_daily`, `cot_reports`) and `pgvector` HNSW indexes (`filing_chunks`).
- **Zero-Key Immediate Boot + Live Adapters**: Works immediately out-of-the-box for `AAPL`, `NVDA`, `MSFT`, `EURUSD`, `BTCUSD`, `GC=F` (plus `GOOGL`, `AMZN`, `META`, `AMD`, `JPM`, `AVGO`, `ES=F`, `CL=F`) while exposing clean production adapters for **EODHD / FMP**, **SEC EDGAR**, **CFTC.gov**, **Stripe** (7-day no-CC trial & monthly/annual checkout), and **Auth.js / Clerk**.

## Quick Start

### 1. Run Backend Quant Engine (Port 8000)
```bash
npm run dev:backend
```

### 2. Run Quant & RAG Unit Tests
```bash
npm run test:backend
```

### 3. Run Frontend Web App (Port 3000)
```bash
npm run dev:frontend
```

Open:
- Landing Page & Event Funnel: `http://localhost:3000`
- Financial Terminal Workspace: `http://localhost:3000/terminal`
- Deterministic Valuation Engine: `http://localhost:3000/terminal/valuation/AAPL`
- 30Y Detrended Seasonality: `http://localhost:3000/terminal/seasonality/AAPL`
- Smart Money (CFTC COT & Insiders): `http://localhost:3000/terminal/smart-money`
- Multi-Asset Screener: `http://localhost:3000/terminal/screener`
