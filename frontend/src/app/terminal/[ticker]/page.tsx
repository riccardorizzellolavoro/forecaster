"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ExternalLink,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { CotPositioningChart } from "@/components/charts/CotPositioningChart";
import { LightweightOhlcChart } from "@/components/charts/LightweightOhlcChart";
import { SeasonalityChart } from "@/components/charts/SeasonalityChart";
import { CustomizeModelsDrawer } from "@/components/terminal/CustomizeModelsDrawer";
import { useTerminal } from "@/components/terminal/TerminalContext";
import { api } from "@/lib/api";
import type {
  FilingParagraph,
  OhlcvResponse,
  SeasonalityResponse,
  SmartMoneyResponse,
  ValuationResponse,
} from "@/lib/types";
import { formatCompactUsd, formatNumber, formatPrice, formatSignedPct } from "@/lib/utils";

type TabId = "overview" | "seasonality" | "smart-money" | "filings";

const TIMEFRAMES = [
  { label: "6M", days: 126 },
  { label: "1Y", days: 252 },
  { label: "2Y", days: 504 },
  { label: "5Y", days: 1260 },
];

const SEASONAL_PRESETS = [
  { label: "Next 30D (Dec 03–Jan 02)", start: 337, end: 2 },
  { label: "Nov 15 – Dec 31", start: 319, end: 365 },
  { label: "Jan 01 – Mar 31", start: 1, end: 90 },
  { label: "Apr 01 – Jun 30", start: 91, end: 181 },
  { label: "Oct 01 – Dec 31", start: 274, end: 365 },
];

function UnifiedTickerWorkspaceContent() {
  const params = useParams<{ ticker: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { openAiDrawer } = useTerminal();

  const ticker = decodeURIComponent(params.ticker || "AAPL").toUpperCase();
  const initialTab = (searchParams.get("tab") as TabId) || "overview";
  const [activeTab, setActiveTab] = useState<TabId>(
    ["overview", "seasonality", "smart-money", "filings"].includes(initialTab)
      ? initialTab
      : "overview"
  );

  // Overview + Valuation state
  const [days, setDays] = useState(504);
  const [enabledModels, setEnabledModels] = useState<string[]>(["dcf", "eva", "peter_lynch"]);
  const [modelsDrawerOpen, setModelsDrawerOpen] = useState(false);

  const [ohlcv, setOhlcv] = useState<OhlcvResponse | null>(null);
  const [valuation, setValuation] = useState<ValuationResponse | null>(null);
  const [upcomingSeasonal, setUpcomingSeasonal] = useState<SeasonalityResponse | null>(null);

  // Interactive Seasonality tab state
  const [startDoy, setStartDoy] = useState(319);
  const [endDoy, setEndDoy] = useState(365);
  const [horizon, setHorizon] = useState<10 | 20 | 30>(20);
  const [visibleHorizons, setVisibleHorizons] = useState({ y10: true, y20: true, y30: true });
  const [seasonalityData, setSeasonalityData] = useState<SeasonalityResponse | null>(null);

  // Smart Money tab state
  const defaultCot =
    ticker === "EURUSD" ? "6E=F" : ticker === "GC=F" || ticker === "BTCUSD" || ticker === "CL=F" ? ticker : "ES=F";
  const [cotContract, setCotContract] = useState(defaultCot);
  const [cotViewMode, setCotViewMode] = useState<"net" | "percentile">("net");
  const [tradeSource, setTradeSource] = useState("ALL");
  const [onlyThisTicker, setOnlyThisTicker] = useState(false);
  const [smartMoney, setSmartMoney] = useState<SmartMoneyResponse | null>(null);
  const [tickerTrades, setTickerTrades] = useState<SmartMoneyResponse | null>(null);

  // Filings tab state
  const [filings, setFilings] = useState<FilingParagraph[]>([]);

  // Sync tab with query parameter changes
  useEffect(() => {
    const t = searchParams.get("tab") as TabId | null;
    if (t && ["overview", "seasonality", "smart-money", "filings"].includes(t)) {
      setActiveTab(t);
    }
  }, [searchParams]);

  // Sync default COT contract when ticker changes
  useEffect(() => {
    const next =
      ticker === "EURUSD"
        ? "6E=F"
        : ticker === "GC=F" || ticker === "BTCUSD" || ticker === "CL=F"
        ? ticker
        : "ES=F";
    setCotContract(next);
  }, [ticker]);

  // Core overview fetches
  useEffect(() => {
    let cancelled = false;
    api
      .getOhlcv(ticker, days)
      .then((res) => {
        if (!cancelled) setOhlcv(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [ticker, days]);

  useEffect(() => {
    let cancelled = false;
    api
      .getValuation(ticker, enabledModels)
      .then((res) => {
        if (!cancelled) setValuation(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [ticker, enabledModels]);

  // Upcoming 30-day seasonal edge for At-a-Glance card (Dec 03 -> Jan 02)
  useEffect(() => {
    let cancelled = false;
    api
      .getSeasonality(ticker, 337, 2, 20)
      .then((res) => {
        if (!cancelled) setUpcomingSeasonal(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [ticker]);

  // Full Seasonality tab fetch
  useEffect(() => {
    let cancelled = false;
    api
      .getSeasonality(ticker, startDoy, endDoy, horizon)
      .then((res) => {
        if (!cancelled) setSeasonalityData(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [ticker, startDoy, endDoy, horizon]);

  // Ticker-specific smart money summary (for Overview card)
  useEffect(() => {
    let cancelled = false;
    api
      .getSmartMoney({ contract: defaultCot, ticker })
      .then((res) => {
        if (!cancelled) setTickerTrades(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [ticker, defaultCot]);

  // Smart Money tab full feed
  useEffect(() => {
    let cancelled = false;
    api
      .getSmartMoney({
        contract: cotContract,
        source: tradeSource,
        ticker: onlyThisTicker ? ticker : undefined,
      })
      .then((res) => {
        if (!cancelled) setSmartMoney(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [cotContract, tradeSource, onlyThisTicker, ticker]);

  // Filings fetch
  useEffect(() => {
    let cancelled = false;
    api
      .getFilings(ticker)
      .then((docs) => {
        if (!cancelled) setFilings(docs);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [ticker]);

  const handleTabChange = (nextTab: TabId) => {
    setActiveTab(nextTab);
    const url =
      nextTab === "overview"
        ? `/terminal/${encodeURIComponent(ticker)}`
        : `/terminal/${encodeURIComponent(ticker)}?tab=${nextTab}`;
    router.replace(url, { scroll: false });
  };

  const handleToggleModel = useCallback((modelId: string) => {
    setEnabledModels((prev) =>
      prev.includes(modelId) ? prev.filter((id) => id !== modelId) : [...prev, modelId]
    );
  }, []);

  const handleRangeSelect = useCallback((s: number, e: number) => {
    setStartDoy(s);
    setEndDoy(e);
  }, []);

  // Derive single calm Smart Money Signal for the At-a-Glance card
  const smartMoneySummary = useMemo(() => {
    const trades = tickerTrades?.trades ?? [];
    const buys = trades.filter((t) => t.transaction_type === "BUY");
    const sells = trades.filter((t) => t.transaction_type === "SELL");
    const hasClusterBuy = buys.some((t) => t.is_cluster);
    const totalBuyUsd = buys.reduce((s, t) => s + t.value_usd, 0);
    const cot = tickerTrades?.active_cot;

    if (hasClusterBuy) {
      return {
        label: "Bullish Insider Cluster",
        tone: "emerald" as const,
        subtitle: `${buys.length} recent buys (${formatCompactUsd(totalBuyUsd)}) · COT ${cot?.commercial_percentile_52w.toFixed(0) ?? "—"}th pct`,
      };
    }
    if (buys.length > sells.length) {
      return {
        label: "Net Insider Buying",
        tone: "emerald" as const,
        subtitle: `${buys.length} disclosed buy${buys.length === 1 ? "" : "s"} (${formatCompactUsd(totalBuyUsd)})`,
      };
    }
    if (sells.length > buys.length) {
      return {
        label: "Heavy Selling",
        tone: "rose" as const,
        subtitle: `${sells.length} recent insider sale${sells.length === 1 ? "" : "s"} disclosed`,
      };
    }
    if (cot?.signal === "Bullish Extreme") {
      return {
        label: "Bullish COT Extreme",
        tone: "emerald" as const,
        subtitle: `Commercial Hedgers at ${cot.commercial_percentile_52w.toFixed(0)}th 52W pct`,
      };
    }
    if (cot?.signal === "Bearish Extreme") {
      return {
        label: "Crowded Speculators",
        tone: "rose" as const,
        subtitle: `Large Speculators at ${cot.large_spec_percentile_52w.toFixed(0)}th 52W pct`,
      };
    }
    return {
      label: "Neutral COT",
      tone: "neutral" as const,
      subtitle: cot
        ? `Commercial Hedgers at ${cot.commercial_percentile_52w.toFixed(0)}th 52W pct`
        : "Balanced institutional positioning",
    };
  }, [tickerTrades]);

  const inst = ohlcv?.instrument ?? valuation?.instrument;
  const seasonalEdge = upcomingSeasonal?.selected_window;
  const activeWindow = seasonalityData?.selected_window;

  const tabs: Array<{ id: TabId; label: string }> = [
    { id: "overview", label: "Overview" },
    { id: "seasonality", label: "Seasonality" },
    { id: "smart-money", label: "Smart Money" },
    { id: "filings", label: "Filings & AI" },
  ];

  return (
    <div className="space-y-8">
      {/* Clean Single-Row Ticker Header + Segmented Control */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-baseline gap-3 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              {inst?.name || ticker}
            </h1>
            <span className="font-mono-num text-sm font-medium text-slate-400">{ticker}</span>
          </div>
          {inst && (
            <div className="mt-1.5 flex items-baseline gap-3">
              <span className="font-mono-num text-xl font-semibold tabular-nums text-white">
                {formatPrice(inst.price, inst.asset_class)}
              </span>
              <span
                className={`font-mono-num text-sm font-medium ${
                  inst.change_1d_pct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                }`}
              >
                {formatSignedPct(inst.change_1d_pct)}
              </span>
              <span className="text-xs text-slate-500">
                {inst.exchange} · {inst.sector}
              </span>
            </div>
          )}
        </div>

        {/* Simple Top Segmented Control */}
        <div
          role="tablist"
          aria-label="Ticker research sections"
          className="inline-flex items-center rounded-lg bg-[#12161F] border border-white/[0.08] p-1 self-start md:self-auto"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                data-testid={`tab-${tab.id}`}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  active ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ================= TAB 1: OVERVIEW ================= */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* At-a-Glance Strip (Strictly 3 Calm Cards, p-6, gap-6, zero nested borders) */}
          <div
            data-testid="at-a-glance-strip"
            className="grid grid-cols-1 md:grid-cols-3 gap-6"
          >
            {/* Card 1: Composite Fair Value */}
            <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-400">Composite Fair Value</span>
                  {valuation?.mispricing_pct !== null && valuation?.mispricing_pct !== undefined && (
                    <span
                      data-testid="overview-mispricing-badge"
                      className={`text-xs font-medium tabular-nums ${
                        valuation.mispricing_pct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                      }`}
                    >
                      {formatSignedPct(valuation.mispricing_pct, 1)}{" "}
                      {valuation.mispricing_pct >= 0 ? "Undervalued" : "Overvalued"}
                    </span>
                  )}
                </div>

                <div
                  data-testid="composite-fair-value"
                  className="mt-3 text-2xl font-semibold tabular-nums text-white"
                >
                  {valuation?.composite_fair_value
                    ? `$${valuation.composite_fair_value.toFixed(2)}`
                    : valuation && !valuation.supports_equity_valuation
                    ? "Macro Asset"
                    : "—"}
                </div>

                <p className="mt-1 text-sm text-slate-400">
                  {valuation?.supports_equity_valuation
                    ? `Price $${valuation.current_price.toFixed(2)} · ${valuation.active_model_ids.length} models active`
                    : "DCF/EVA apply to corporate equities"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setModelsDrawerOpen(true)}
                data-testid="customize-models-btn"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3B82F6] hover:text-blue-400 transition-colors self-start cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Customize Models
              </button>
            </div>

            {/* Card 2: Seasonal Edge */}
            <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-400">
                    Seasonal Edge (Next 30D)
                  </span>
                  {seasonalEdge && (
                    <span
                      className={`text-xs font-medium tabular-nums ${
                        seasonalEdge.avg_return_pct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                      }`}
                    >
                      Avg {formatSignedPct(seasonalEdge.avg_return_pct)}
                    </span>
                  )}
                </div>

                <div
                  data-testid="overview-seasonal-winrate"
                  className="mt-3 text-2xl font-semibold tabular-nums text-white"
                >
                  {seasonalEdge ? `${seasonalEdge.win_rate_pct.toFixed(1)}% Win Rate` : "—"}
                </div>

                <p className="mt-1 text-sm text-slate-400">
                  {seasonalEdge
                    ? `${seasonalEdge.start_label} – ${seasonalEdge.end_label} · ${seasonalEdge.sample_years}Y history`
                    : "Computing 30-year detrended cycle..."}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleTabChange("seasonality")}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#3B82F6] hover:text-blue-400 transition-colors self-start cursor-pointer"
              >
                Open 10/20/30Y Chart
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Card 3: Smart Money Signal */}
            <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 flex flex-col justify-between gap-5">
              <div>
                <span className="text-xs font-medium text-slate-400">Smart Money Signal</span>

                <div className="mt-3">
                  <span
                    data-testid="overview-smart-money-pill"
                    className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ${
                      smartMoneySummary.tone === "emerald"
                        ? "bg-[#10B981]/15 text-[#10B981]"
                        : smartMoneySummary.tone === "rose"
                        ? "bg-[#F43F5E]/15 text-[#F43F5E]"
                        : "bg-white/[0.07] text-slate-200"
                    }`}
                  >
                    {smartMoneySummary.label}
                  </span>
                </div>

                <p className="mt-2 text-sm text-slate-400">{smartMoneySummary.subtitle}</p>
              </div>

              <button
                type="button"
                onClick={() => handleTabChange("smart-money")}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#3B82F6] hover:text-blue-400 transition-colors self-start cursor-pointer"
              >
                Inspect Form 4 &amp; COT
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Primary Full-Width Price Chart (Clean 420px Prominence) */}
          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-white">Price History</h2>
                <p className="text-xs text-slate-400 mt-0.5">Daily OHLC candlesticks</p>
              </div>

              <div className="inline-flex items-center rounded-lg bg-[#0B0E14] border border-white/[0.08] p-0.5">
                {TIMEFRAMES.map((tf) => (
                  <button
                    key={tf.label}
                    type="button"
                    onClick={() => setDays(tf.days)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                      days === tf.days
                        ? "bg-white/10 text-white"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {tf.label}
                  </button>
                ))}
              </div>
            </div>

            {ohlcv ? (
              <LightweightOhlcChart
                bars={ohlcv.bars}
                assetClass={ohlcv.instrument.asset_class}
                height={420}
              />
            ) : (
              <div className="h-[420px] rounded-lg bg-[#0B0E14]/60 animate-pulse" />
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 2: SEASONALITY ================= */}
      {activeTab === "seasonality" && (
        <div className="space-y-6">
          {/* 3-Card Summary Strip */}
          {activeWindow && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
                <span className="text-xs font-medium text-slate-400">Historical Win Rate</span>
                <div
                  data-testid="seasonal-win-rate"
                  className={`mt-2 text-2xl font-semibold tabular-nums ${
                    activeWindow.win_rate_pct >= 60 ? "text-[#10B981]" : "text-white"
                  }`}
                >
                  {activeWindow.win_rate_pct.toFixed(1)}%
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  {activeWindow.start_label} – {activeWindow.end_label} ({activeWindow.sample_years} yrs)
                </p>
              </div>

              <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
                <span className="text-xs font-medium text-slate-400">Average Return</span>
                <div
                  className={`mt-2 text-2xl font-semibold tabular-nums ${
                    activeWindow.avg_return_pct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                  }`}
                >
                  {formatSignedPct(activeWindow.avg_return_pct)}
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  Median {formatSignedPct(activeWindow.median_return_pct)}
                </p>
              </div>

              <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
                <span className="text-xs font-medium text-slate-400">Average Max Drawdown</span>
                <div className="mt-2 text-2xl font-semibold tabular-nums text-[#F43F5E]">
                  {activeWindow.avg_max_drawdown_pct.toFixed(2)}%
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  Worst intra-window {activeWindow.worst_max_drawdown_pct.toFixed(2)}%
                </p>
              </div>
            </div>
          )}

          {/* Drag-Select Detrended Seasonality Chart */}
          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Detrended 10 / 20 / 30-Year Seasonality
                </h2>
                <p
                  data-testid="selected-seasonal-window"
                  className="text-xs text-slate-400 mt-0.5"
                >
                  Drag across the chart to select any date window · Active:{" "}
                  {activeWindow ? `${activeWindow.start_label} → ${activeWindow.end_label}` : "—"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* Curve visibility toggles */}
                <div className="flex items-center gap-3 text-xs text-slate-300">
                  {(
                    [
                      { key: "y10", label: "10Y" },
                      { key: "y20", label: "20Y" },
                      { key: "y30", label: "30Y" },
                    ] as const
                  ).map((item) => (
                    <label key={item.key} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={visibleHorizons[item.key]}
                        onChange={() =>
                          setVisibleHorizons((p) => ({ ...p, [item.key]: !p[item.key] }))
                        }
                        className="accent-[#3B82F6]"
                      />
                      {item.label}
                    </label>
                  ))}
                </div>

                {/* Lookback Horizon */}
                <div className="inline-flex items-center rounded-lg bg-[#0B0E14] border border-white/[0.08] p-0.5">
                  {([10, 20, 30] as const).map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setHorizon(h)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                        horizon === h ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
                      }`}
                    >
                      {h}Y
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Preset Date Windows */}
            <div className="flex flex-wrap gap-2">
              {SEASONAL_PRESETS.map((p) => {
                const selected = startDoy === p.start && endDoy === p.end;
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setStartDoy(p.start);
                      setEndDoy(p.end);
                    }}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer ${
                      selected
                        ? "bg-[#3B82F6] text-white"
                        : "bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]"
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            {seasonalityData ? (
              <SeasonalityChart
                curves={seasonalityData.curves}
                startDoy={startDoy}
                endDoy={endDoy}
                visibleHorizons={visibleHorizons}
                onRangeSelect={handleRangeSelect}
              />
            ) : (
              <div className="h-[380px] rounded-lg bg-[#0B0E14]/60 animate-pulse" />
            )}
          </div>

          {/* Clean Year-by-Year Table */}
          {activeWindow && (
            <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
              <h3 className="text-sm font-semibold text-white">
                Year-by-Year Breakdown ({activeWindow.start_label} – {activeWindow.end_label})
              </h3>
              <div className="overflow-x-auto max-h-[380px] overflow-y-auto terminal-scroll">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-xs font-medium text-slate-400">
                      <th className="py-2.5 pr-4">Year</th>
                      <th className="py-2.5 px-4">Window</th>
                      <th className="py-2.5 px-4 text-right">Return</th>
                      <th className="py-2.5 pl-4 text-right">Max Drawdown</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {activeWindow.yearly_breakdown.map((row) => (
                      <tr key={row.year} className="hover:bg-white/[0.02]">
                        <td className="py-2.5 pr-4 font-mono-num font-medium text-white">
                          {row.year}
                        </td>
                        <td className="py-2.5 px-4 font-mono-num text-xs text-slate-400">
                          {row.start_date} → {row.end_date}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono-num font-medium ${
                            row.return_pct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                          }`}
                        >
                          {formatSignedPct(row.return_pct)}
                        </td>
                        <td className="py-2.5 pl-4 text-right font-mono-num text-slate-400">
                          {row.max_drawdown_pct.toFixed(2)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 3: SMART MONEY ================= */}
      {activeTab === "smart-money" && (
        <div className="space-y-6">
          {/* CFTC COT Positioning Card */}
          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-white">CFTC Commitment of Traders</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {smartMoney?.active_cot
                    ? `${smartMoney.active_cot.contract_name} · Commercial Hedgers ${smartMoney.active_cot.commercial_percentile_52w.toFixed(0)}th 52W pct`
                    : "Weekly futures positioning"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {(smartMoney?.contracts ?? []).map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => setCotContract(c.code)}
                      className={`rounded-full px-3 py-1 font-mono-num text-xs font-medium transition cursor-pointer ${
                        cotContract === c.code
                          ? "bg-[#3B82F6] text-white"
                          : "bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]"
                      }`}
                    >
                      {c.code}
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center rounded-lg bg-[#0B0E14] border border-white/[0.08] p-0.5">
                  <button
                    type="button"
                    onClick={() => setCotViewMode("net")}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                      cotViewMode === "net" ? "bg-white/10 text-white" : "text-slate-400"
                    }`}
                  >
                    Net
                  </button>
                  <button
                    type="button"
                    onClick={() => setCotViewMode("percentile")}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                      cotViewMode === "percentile" ? "bg-white/10 text-white" : "text-slate-400"
                    }`}
                  >
                    52W %
                  </button>
                </div>
              </div>
            </div>

            {smartMoney?.active_cot ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-1 pb-2 border-b border-white/[0.08]">
                  <div>
                    <div className="text-xs text-slate-400">Commercial Hedgers</div>
                    <div className="mt-1 text-xl font-semibold tabular-nums text-white">
                      {formatNumber(
                        smartMoney.active_cot.points[smartMoney.active_cot.points.length - 1]
                          ?.commercial_net
                      )}
                    </div>
                    <div className="text-xs text-[#10B981]">
                      {smartMoney.active_cot.commercial_percentile_52w.toFixed(0)}th percentile
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Large Speculators</div>
                    <div className="mt-1 text-xl font-semibold tabular-nums text-white">
                      {formatNumber(
                        smartMoney.active_cot.points[smartMoney.active_cot.points.length - 1]
                          ?.large_spec_net
                      )}
                    </div>
                    <div className="text-xs text-slate-400">
                      {smartMoney.active_cot.large_spec_percentile_52w.toFixed(0)}th percentile
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Regime Signal</div>
                    <div className="mt-1.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          smartMoney.active_cot.signal === "Bullish Extreme"
                            ? "bg-[#10B981]/15 text-[#10B981]"
                            : smartMoney.active_cot.signal === "Bearish Extreme"
                            ? "bg-[#F43F5E]/15 text-[#F43F5E]"
                            : "bg-white/[0.07] text-slate-300"
                        }`}
                      >
                        {smartMoney.active_cot.signal}
                      </span>
                    </div>
                  </div>
                </div>

                <CotPositioningChart
                  points={smartMoney.active_cot.points}
                  contractName={smartMoney.active_cot.contract_name}
                  viewMode={cotViewMode}
                />
              </>
            ) : (
              <div className="h-[360px] rounded-lg bg-[#0B0E14]/60 animate-pulse" />
            )}
          </div>

          {/* SEC Form 4 & Congress Feed */}
          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  SEC Form 4 &amp; Congressional Disclosures
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Executive cluster buys and US Congress PTR filings
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyThisTicker}
                    onChange={(e) => setOnlyThisTicker(e.target.checked)}
                    className="accent-[#3B82F6]"
                  />
                  Only {ticker}
                </label>

                <select
                  value={tradeSource}
                  onChange={(e) => setTradeSource(e.target.value)}
                  aria-label="Filter disclosure source"
                  className="rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#3B82F6]"
                >
                  <option value="ALL">All Sources</option>
                  <option value="SEC_FORM_4">SEC Form 4</option>
                  <option value="US_CONGRESS">US Congress</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs font-medium text-slate-400">
                    <th className="py-2.5 pr-4">Ticker</th>
                    <th className="py-2.5 px-4">Filer</th>
                    <th className="py-2.5 px-4">Side</th>
                    <th className="py-2.5 px-4 text-right">Value</th>
                    <th className="py-2.5 pl-4 text-right">Post-Trade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {(smartMoney?.trades ?? []).map((tr) => (
                    <tr key={tr.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 pr-4">
                        <span className="font-mono-num font-semibold text-white">{tr.ticker}</span>
                        {tr.is_cluster && (
                          <span className="ml-2 text-[11px] font-medium text-[#10B981]">
                            Cluster ×{tr.cluster_size}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-200 font-medium">{tr.person_name}</div>
                        <div className="text-xs text-slate-500">
                          {tr.role_or_party} · {tr.trade_date}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-xs font-medium ${
                            tr.transaction_type === "BUY" ? "text-[#10B981]" : "text-[#F43F5E]"
                          }`}
                        >
                          {tr.transaction_type}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-white">
                        {formatCompactUsd(tr.value_usd)}
                      </td>
                      <td className="py-3 pl-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <span
                            className={`font-mono-num font-medium ${
                              tr.post_trade_return_pct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                            }`}
                          >
                            {formatSignedPct(tr.post_trade_return_pct)}
                          </span>
                          <a
                            href={tr.filing_url}
                            target="_blank"
                            rel="noreferrer"
                            aria-label="Open filing"
                            className="text-slate-500 hover:text-white"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 4: FILINGS & AI ================= */}
      {activeTab === "filings" && (
        <div className="space-y-6">
          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                Indexed Filings &amp; Citation-Locked AI
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                {filings.length} verified paragraphs indexed from Q1–Q4 &apos;26 earnings calls and
                SEC filings.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openAiDrawer("Scan latest earnings call for red flags")}
                className="rounded-full bg-white/[0.06] hover:bg-white/[0.1] px-3.5 py-1.5 text-xs font-medium text-slate-200 transition cursor-pointer"
              >
                Red flags
              </button>
              <button
                type="button"
                onClick={() => openAiDrawer("Compare Q3 vs Q4 management tone")}
                className="rounded-full bg-white/[0.06] hover:bg-white/[0.1] px-3.5 py-1.5 text-xs font-medium text-slate-200 transition cursor-pointer"
              >
                Tone shift
              </button>
              <button
                type="button"
                onClick={() => openAiDrawer()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] px-4 py-1.5 text-xs font-medium text-white transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Ask AI Analyst
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 divide-y divide-white/[0.08]">
            {filings.map((para) => (
              <div key={para.id} className="py-5 first:pt-0 last:pb-0 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono-num text-xs font-medium text-[#3B82F6]">
                      {para.citation_tag}
                    </span>
                    <span className="text-sm font-medium text-white">{para.section_title}</span>
                  </div>
                  <span className="text-xs text-slate-500 shrink-0">
                    {para.speaker} · {para.published_at}
                  </span>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">{para.content}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Slide-Over Model Customization Drawer */}
      <CustomizeModelsDrawer
        open={modelsDrawerOpen}
        valuation={valuation}
        enabledModels={enabledModels}
        onToggleModel={handleToggleModel}
        onClose={() => setModelsDrawerOpen(false)}
      />
    </div>
  );
}

export default function UnifiedTickerPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="h-36 rounded-xl bg-[#12161F] border border-white/[0.08] animate-pulse" />
            <div className="h-36 rounded-xl bg-[#12161F] border border-white/[0.08] animate-pulse" />
            <div className="h-36 rounded-xl bg-[#12161F] border border-white/[0.08] animate-pulse" />
          </div>
          <div className="h-[440px] rounded-xl bg-[#12161F] border border-white/[0.08] animate-pulse" />
        </div>
      }
    >
      <UnifiedTickerWorkspaceContent />
    </Suspense>
  );
}
