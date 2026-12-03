"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshCw, SlidersHorizontal, Upload } from "lucide-react";
import { CotPositioningChart } from "@/components/charts/CotPositioningChart";
import { SeasonalityChart } from "@/components/charts/SeasonalityChart";
import { TradingViewEmbedWidget } from "@/components/tradingview/TradingViewEmbedWidget";
import { localDb } from "@/lib/db";
import type { MarketInstrument } from "@/lib/markets";
import {
  COT_CONTRACTS,
  fetchLiveCftcCot,
  getLocalCotSeries,
  parseCotCsv,
  type CotSeries,
} from "@/lib/quant/cot";
import {
  computeLocalSeasonality,
  parseCsvOhlcv,
  type DailyClosePoint,
} from "@/lib/quant/seasonality";
import type { LocalValuationResult } from "@/lib/quant/valuation";
import { formatNumber, formatSignedPct } from "@/lib/utils";

/* ==================== TAB 2: TECHNICALS & FUNDAMENTALS ==================== */

interface TechnicalsTabProps {
  instrument: MarketInstrument;
  valuation: LocalValuationResult;
  onOpenFairValueDrawer: () => void;
}

export function TechnicalsFundamentalsTab({
  instrument,
  valuation,
  onOpenFairValueDrawer,
}: TechnicalsTabProps) {
  return (
    <div className="space-y-6">
      {/* Local Fair Value Card (Auto-Hidden for Non-Equity Assets like Forex/Bonds/Indices/Crypto/Futures) */}
      {instrument.isEquity && valuation.isEquity && (
        <div
          data-testid="equity-fair-value-card"
          className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-slate-400">
                Local Composite Fair Value
              </span>
              {valuation.mispricingPct !== null && (
                <span
                  className={`text-xs font-medium tabular-nums ${
                    valuation.mispricingPct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                  }`}
                >
                  {formatSignedPct(valuation.mispricingPct, 1)}{" "}
                  {valuation.mispricingPct >= 0 ? "Undervalued" : "Overvalued"}
                </span>
              )}
            </div>
            <div
              data-testid="local-composite-fv"
              className="mt-2 text-2xl font-semibold tabular-nums text-white"
            >
              {valuation.compositeFairValue !== null
                ? `$${valuation.compositeFairValue.toFixed(2)}`
                : "—"}
            </div>
            <p className="mt-1 text-sm text-slate-400">
              {valuation.activeModelIds.length} models active · Piotroski{" "}
              {valuation.piotroski?.score}/9 · Altman Z {valuation.altman?.zScore}
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenFairValueDrawer}
            data-testid="open-fair-value-drawer-btn"
            className="inline-flex items-center gap-2 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] px-4 py-2.5 text-xs font-medium text-white transition cursor-pointer self-start sm:self-auto"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Customize Fair Value Models
          </button>
        </div>
      )}

      {/* TradingView Technical Analysis Gauge + Symbol Profile */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Technical Analysis Gauge</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Live oscillators &amp; moving averages for {instrument.symbol}
            </p>
          </div>
          <TradingViewEmbedWidget
            testId="tv-technical-analysis"
            height={420}
            scriptUrl="https://s3.tradingview.com/external-embedding/embed-widget-technical-analysis.js"
            config={{
              interval: "1D",
              width: "100%",
              isTransparent: true,
              height: 420,
              symbol: instrument.symbol,
              showIntervalTabs: true,
              displayMode: "single",
              locale: "en",
              colorTheme: "dark",
            }}
          />
        </div>

        <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Symbol Profile</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Instrument overview &amp; metadata ({instrument.exchange})
            </p>
          </div>
          <TradingViewEmbedWidget
            testId="tv-symbol-profile"
            height={420}
            scriptUrl="https://s3.tradingview.com/external-embedding/embed-widget-symbol-profile.js"
            config={{
              width: "100%",
              height: 420,
              isTransparent: true,
              colorTheme: "dark",
              symbol: instrument.symbol,
              locale: "en",
            }}
          />
        </div>
      </div>

      {/* TradingView Financials Widget (Equities) */}
      {instrument.isEquity && (
        <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Financial Statements &amp; Ratios</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Live TradingView income, balance sheet, and valuation ratios for {instrument.symbol}
            </p>
          </div>
          <TradingViewEmbedWidget
            testId="tv-financials"
            height={520}
            scriptUrl="https://s3.tradingview.com/external-embedding/embed-widget-financials.js"
            config={{
              isTransparent: true,
              largeChartUrl: "",
              displayMode: "regular",
              width: "100%",
              height: 520,
              colorTheme: "dark",
              symbol: instrument.symbol,
              locale: "en",
            }}
          />
        </div>
      )}
    </div>
  );
}

/* ==================== TAB 3: SEASONALITY & COT ==================== */

const SEASONAL_PRESETS = [
  { label: "Nov 15 – Dec 31", start: 319, end: 365 },
  { label: "Jan 01 – Mar 31", start: 1, end: 90 },
  { label: "Apr 01 – Jun 30", start: 91, end: 181 },
  { label: "Oct 01 – Dec 31", start: 274, end: 365 },
];

export function SeasonalityCotTab({ instrument }: { instrument: MarketInstrument }) {
  const [startDoy, setStartDoy] = useState(319);
  const [endDoy, setEndDoy] = useState(365);
  const [horizon, setHorizon] = useState<10 | 20 | 30>(20);
  const [visibleHorizons, setVisibleHorizons] = useState({ y10: true, y20: true, y30: true });
  const [customSeries, setCustomSeries] = useState<DailyClosePoint[] | null>(null);

  const [cotCode, setCotCode] = useState(instrument.cotCode || "ES1!");
  const [cotView, setCotView] = useState<"net" | "percentile">("net");
  const [cotSeries, setCotSeries] = useState<CotSeries>(() =>
    getLocalCotSeries(instrument.cotCode || "ES1!")
  );
  const [refreshingCot, setRefreshingCot] = useState(false);
  const [cotNotice, setCotNotice] = useState<string | null>(null);

  const priceCsvInputRef = useRef<HTMLInputElement | null>(null);
  const cotCsvInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setCustomSeries(null);
    const linked = instrument.cotCode || "ES1!";
    setCotCode(linked);
  }, [instrument.symbol, instrument.cotCode]);

  useEffect(() => {
    let cancelled = false;
    localDb.getKv<CotSeries | null>(`cot_cache_${cotCode}`, null).then((cached) => {
      if (!cancelled) {
        setCotSeries(cached ?? getLocalCotSeries(cotCode));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [cotCode]);

  const seasonality = useMemo(
    () => computeLocalSeasonality(instrument.symbol, startDoy, endDoy, horizon, customSeries),
    [instrument.symbol, startDoy, endDoy, horizon, customSeries]
  );

  const handleRangeSelect = useCallback((s: number, e: number) => {
    setStartDoy(s);
    setEndDoy(e);
  }, []);

  const handleRefreshCftc = async () => {
    setRefreshingCot(true);
    setCotNotice(null);
    try {
      const live = await fetchLiveCftcCot(cotCode);
      setCotSeries(live);
      await localDb.setKv(`cot_cache_${cotCode}`, live);
      setCotNotice("Synced live from CFTC.gov & cached to local SQLite.");
    } catch {
      const local = getLocalCotSeries(cotCode);
      setCotSeries(local);
      setCotNotice("CFTC.gov CORS/network blocked in browser — using embedded local COT series (or import CSV).");
    } finally {
      setRefreshingCot(false);
    }
  };

  const handlePriceCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseCsvOhlcv(text);
    if (parsed.length > 60) {
      setCustomSeries(parsed);
    }
    e.target.value = "";
  };

  const handleCotCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseCotCsv(cotCode, text);
      setCotSeries(parsed);
      await localDb.setKv(`cot_cache_${cotCode}`, parsed);
      setCotNotice("Imported local COT CSV & cached to SQLite.");
    } catch (err) {
      setCotNotice(err instanceof Error ? err.message : "Failed to parse CSV.");
    }
    e.target.value = "";
  };

  const win = seasonality.selected_window;
  const latestCot = cotSeries.points[cotSeries.points.length - 1];

  return (
    <div className="space-y-6">
      {/* 10/20/30-Year Detrended Seasonality Panel */}
      <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-white">
              10 / 20 / 30-Year Detrended Seasonality · {instrument.symbol}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Drag on chart to backtest any window · {seasonality.source}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 text-xs text-slate-300">
              {(["y10", "y20", "y30"] as const).map((k) => (
                <label key={k} className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={visibleHorizons[k]}
                    onChange={() => setVisibleHorizons((p) => ({ ...p, [k]: !p[k] }))}
                    className="accent-[#3B82F6]"
                  />
                  {k.slice(1)}Y
                </label>
              ))}
            </div>

            <div className="inline-flex items-center rounded-lg bg-[#0B0E14] border border-white/[0.08] p-0.5">
              {([10, 20, 30] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHorizon(h)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                    horizon === h ? "bg-white/10 text-white" : "text-slate-400"
                  }`}
                >
                  {h}Y
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => priceCsvInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-3 py-1.5 text-xs font-medium text-slate-300 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Import CSV
            </button>
            <input
              ref={priceCsvInputRef}
              type="file"
              accept=".csv"
              onChange={handlePriceCsv}
              className="hidden"
            />
          </div>
        </div>

        {/* Window Presets + 3 Key Metrics */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {SEASONAL_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setStartDoy(p.start);
                  setEndDoy(p.end);
                }}
                className={`rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer ${
                  startDoy === p.start && endDoy === p.end
                    ? "bg-[#3B82F6] text-white"
                    : "bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-6 text-xs">
            <div>
              <span className="text-slate-400">Win Rate: </span>
              <span className="font-mono-num font-semibold text-[#10B981]">
                {win.win_rate_pct.toFixed(1)}%
              </span>
            </div>
            <div>
              <span className="text-slate-400">Avg Return: </span>
              <span
                className={`font-mono-num font-semibold ${
                  win.avg_return_pct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                }`}
              >
                {formatSignedPct(win.avg_return_pct)}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Avg DD: </span>
              <span className="font-mono-num font-semibold text-[#F43F5E]">
                {win.avg_max_drawdown_pct.toFixed(2)}%
              </span>
            </div>
          </div>
        </div>

        <SeasonalityChart
          curves={seasonality.curves}
          startDoy={startDoy}
          endDoy={endDoy}
          visibleHorizons={visibleHorizons}
          onRangeSelect={handleRangeSelect}
        />
      </div>

      {/* CFTC Commitment of Traders Panel */}
      <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-white">
              CFTC Commitment of Traders · {cotSeries.name}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">{cotSeries.source}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={cotCode}
              onChange={(e) => setCotCode(e.target.value)}
              aria-label="Select CFTC Futures Contract"
              className="rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-1.5 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
            >
              {COT_CONTRACTS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center rounded-lg bg-[#0B0E14] border border-white/[0.08] p-0.5">
              <button
                type="button"
                onClick={() => setCotView("net")}
                className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  cotView === "net" ? "bg-white/10 text-white" : "text-slate-400"
                }`}
              >
                Net
              </button>
              <button
                type="button"
                onClick={() => setCotView("percentile")}
                className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  cotView === "percentile" ? "bg-white/10 text-white" : "text-slate-400"
                }`}
              >
                52W %
              </button>
            </div>

            <button
              type="button"
              disabled={refreshingCot}
              onClick={handleRefreshCftc}
              data-testid="cot-refresh-btn"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-50 px-3 py-1.5 text-xs font-medium text-white transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingCot ? "animate-spin" : ""}`} />
              Refresh CFTC
            </button>

            <button
              type="button"
              onClick={() => cotCsvInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-3 py-1.5 text-xs font-medium text-slate-300 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              CSV
            </button>
            <input
              ref={cotCsvInputRef}
              type="file"
              accept=".csv"
              onChange={handleCotCsv}
              className="hidden"
            />
          </div>
        </div>

        {cotNotice && <p className="text-xs text-slate-400">{cotNotice}</p>}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pb-2 border-b border-white/[0.08]">
          <div>
            <div className="text-xs text-slate-400">Commercial Hedgers Net</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-white">
              {formatNumber(latestCot?.commercial_net)}
            </div>
            <div className="text-xs text-[#10B981]">
              {cotSeries.commercialPercentile52w.toFixed(0)}th 52W pct
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Large Speculators Net</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-white">
              {formatNumber(latestCot?.large_spec_net)}
            </div>
            <div className="text-xs text-slate-400">
              {cotSeries.largeSpecPercentile52w.toFixed(0)}th 52W pct
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Extreme Signal</div>
            <div className="mt-1.5">
              <span
                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  cotSeries.signal === "Bullish Extreme"
                    ? "bg-[#10B981]/15 text-[#10B981]"
                    : cotSeries.signal === "Bearish Extreme"
                    ? "bg-[#F43F5E]/15 text-[#F43F5E]"
                    : "bg-white/[0.06] text-slate-300"
                }`}
              >
                {cotSeries.signal}
              </span>
            </div>
          </div>
        </div>

        <CotPositioningChart
          points={cotSeries.points}
          contractName={cotSeries.name}
          viewMode={cotView}
        />
      </div>
    </div>
  );
}

/* ==================== TAB 4: MARKET PULSE ==================== */

export function MarketPulseTab() {
  const [heatmapMode, setHeatmapMode] = useState<"stocks" | "crypto">("stocks");

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* TradingView Market Overview */}
        <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Global Market Overview</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Indices, Bonds, Forex, Crypto &amp; Futures live pulse
            </p>
          </div>
          <TradingViewEmbedWidget
            testId="tv-market-overview"
            height={520}
            scriptUrl="https://s3.tradingview.com/external-embedding/embed-widget-market-overview.js"
            config={{
              colorTheme: "dark",
              dateRange: "12M",
              showChart: true,
              locale: "en",
              width: "100%",
              height: 520,
              isTransparent: true,
              showSymbolLogo: true,
              tabs: [
                {
                  title: "Indices",
                  symbols: [
                    { s: "FOREXCOM:SPXUSD", d: "S&P 500" },
                    { s: "FOREXCOM:NSXUSD", d: "Nasdaq 100" },
                    { s: "INDEX:DEU40", d: "DAX 40" },
                    { s: "INDEX:FTSEMIB", d: "FTSE MIB" },
                    { s: "TVC:VIX", d: "VIX" },
                  ],
                },
                {
                  title: "Bonds",
                  symbols: [
                    { s: "TVC:US10Y", d: "US 10Y Yield" },
                    { s: "TVC:US02Y", d: "US 2Y Yield" },
                    { s: "TVC:DE10Y", d: "DE 10Y Yield" },
                    { s: "EUREX:FGBL1!", d: "Euro-Bund" },
                    { s: "CBOT:ZB1!", d: "US 30Y Bond" },
                  ],
                },
                {
                  title: "Forex & Crypto",
                  symbols: [
                    { s: "FX:EURUSD", d: "EUR/USD" },
                    { s: "FX:USDJPY", d: "USD/JPY" },
                    { s: "BINANCE:BTCUSDT", d: "Bitcoin" },
                    { s: "BINANCE:ETHUSDT", d: "Ethereum" },
                    { s: "COMEX:GC1!", d: "Gold Futures" },
                  ],
                },
              ],
            }}
          />
        </div>

        {/* TradingView Economic Calendar */}
        <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Economic Calendar</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Upcoming central bank decisions, CPI, payrolls &amp; macro releases
            </p>
          </div>
          <TradingViewEmbedWidget
            testId="tv-economic-calendar"
            height={520}
            scriptUrl="https://s3.tradingview.com/external-embedding/embed-widget-events.js"
            config={{
              colorTheme: "dark",
              isTransparent: true,
              width: "100%",
              height: 520,
              locale: "en",
              importanceFilter: "-1,0,1",
              countryFilter: "us,eu,gb,jp,de,it",
            }}
          />
        </div>
      </div>

      {/* TradingView Stock / Crypto Heatmap */}
      <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Market Heatmap</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Real-time sector breadth across S&amp;P 500 or global crypto
            </p>
          </div>
          <div className="inline-flex items-center rounded-lg bg-[#0B0E14] border border-white/[0.08] p-0.5">
            <button
              type="button"
              onClick={() => setHeatmapMode("stocks")}
              className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                heatmapMode === "stocks" ? "bg-white/10 text-white" : "text-slate-400"
              }`}
            >
              Stocks (S&amp;P 500)
            </button>
            <button
              type="button"
              onClick={() => setHeatmapMode("crypto")}
              className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                heatmapMode === "crypto" ? "bg-white/10 text-white" : "text-slate-400"
              }`}
            >
              Crypto
            </button>
          </div>
        </div>

        {heatmapMode === "stocks" ? (
          <TradingViewEmbedWidget
            testId="tv-stock-heatmap"
            height={520}
            scriptUrl="https://s3.tradingview.com/external-embedding/embed-widget-stock-heatmap.js"
            config={{
              exchanges: [],
              dataSource: "SPX500",
              grouping: "sector",
              blockSize: "market_cap_basic",
              blockColor: "change",
              locale: "en",
              colorTheme: "dark",
              hasTopBar: false,
              isDataSetEnabled: false,
              isZoomEnabled: true,
              hasSymbolTooltip: true,
              width: "100%",
              height: 520,
            }}
          />
        ) : (
          <TradingViewEmbedWidget
            testId="tv-crypto-heatmap"
            height={520}
            scriptUrl="https://s3.tradingview.com/external-embedding/embed-widget-crypto-coins-heatmap.js"
            config={{
              dataSource: "Crypto",
              blockSize: "market_cap_calc",
              blockColor: "24h_close_change|5",
              locale: "en",
              colorTheme: "dark",
              hasTopBar: false,
              isDataSetEnabled: false,
              isZoomEnabled: true,
              hasSymbolTooltip: true,
              width: "100%",
              height: 520,
            }}
          />
        )}
      </div>
    </div>
  );
}
