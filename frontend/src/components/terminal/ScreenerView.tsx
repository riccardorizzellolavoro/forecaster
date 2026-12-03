"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw, SlidersHorizontal, Star, X } from "lucide-react";
import { PresetToolbar } from "@/components/terminal/PresetToolbar";
import type { MarketCategoryId } from "@/lib/markets";
import {
  runLocalScreener,
  type ScreenerFilter,
  type ScreenerMode,
} from "@/lib/quant/screener";
import { formatPrice, formatSignedPct } from "@/lib/utils";

interface ScreenerViewProps {
  onSelectSymbol: (
    symbol: string,
    tab?: "chart" | "valuation" | "seasonality" | "mood" | "smart-money"
  ) => void;
}

const MODES: Array<{ id: ScreenerMode; label: string; subtitle: string }> = [
  {
    id: "combo",
    label: "Combo",
    subtitle: "High-conviction alignments across Seasonality, Pattern, MMM & Fair Value",
  },
  {
    id: "valuation",
    label: "Valuation",
    subtitle: "Fair Value upside %, Piotroski F-Score, Rule of 40 (>=40), and Altman Z-Score",
  },
  {
    id: "pattern",
    label: "Pattern",
    subtitle: "4–5 Star Pattern Robustness and high directional probability",
  },
  {
    id: "seasonality",
    label: "Seasonality",
    subtitle: "Assets entering strong 30-day historical windows (>75% win rate)",
  },
  {
    id: "mood",
    label: "Market Mood",
    subtitle: "Extreme Panic (<-70), Extreme FOMO (>+70), or active Bullish/Bearish Divergences",
  },
  {
    id: "breakeven",
    label: "Breakeven",
    subtitle: "Turnaround companies posting Net Income > 0 after >=5 consecutive losing quarters",
  },
];

export function ScreenerView({ onSelectSymbol }: ScreenerViewProps) {
  const [mode, setMode] = useState<ScreenerMode>("combo");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [minUpside, setMinUpside] = useState("");
  const [minPiotroski, setMinPiotroski] = useState("");
  const [minRuleOf40, setMinRuleOf40] = useState("");
  const [minAltmanZ, setMinAltmanZ] = useState("");
  const [minSeasonalWr, setMinSeasonalWr] = useState("");
  const [minPatternStars, setMinPatternStars] = useState("");
  const [minPatternProb, setMinPatternProb] = useState("");
  const [moodFilter, setMoodFilter] = useState<ScreenerFilter["moodFilter"]>("all");
  const [onlyInsiderBuys, setOnlyInsiderBuys] = useState(false);
  const [onlyInsiderCluster, setOnlyInsiderCluster] = useState(false);
  const [category, setCategory] = useState<"all" | MarketCategoryId>("all");
  const [search, setSearch] = useState("");

  const resetNumericFilters = () => {
    setMinUpside("");
    setMinPiotroski("");
    setMinRuleOf40("");
    setMinAltmanZ("");
    setMinSeasonalWr("");
    setMinPatternStars("");
    setMinPatternProb("");
    setMoodFilter("all");
    setOnlyInsiderBuys(false);
    setOnlyInsiderCluster(false);
    setCategory("all");
    setSearch("");
  };

  const handleSelectMode = (nextMode: ScreenerMode) => {
    setMode(nextMode);
    resetNumericFilters();
    if (nextMode === "valuation") {
      setCategory("stocks");
    } else if (nextMode === "pattern") {
      setMinPatternStars("3.5");
    } else if (nextMode === "seasonality") {
      setMinSeasonalWr("65");
    } else if (nextMode === "mood") {
      setMoodFilter("extremes");
    } else if (nextMode === "breakeven") {
      setCategory("stocks");
    }
  };

  const filterObj: ScreenerFilter = useMemo(
    () => ({
      mode,
      minUpsidePct: minUpside !== "" ? Number(minUpside) : null,
      minPiotroski: minPiotroski !== "" ? Number(minPiotroski) : null,
      minRuleOf40: minRuleOf40 !== "" ? Number(minRuleOf40) : null,
      minAltmanZ: minAltmanZ !== "" ? Number(minAltmanZ) : null,
      minSeasonalWinRate: minSeasonalWr !== "" ? Number(minSeasonalWr) : null,
      minPatternStars: minPatternStars !== "" ? Number(minPatternStars) : null,
      minPatternProb: minPatternProb !== "" ? Number(minPatternProb) : null,
      moodFilter,
      onlyInsiderBuys,
      onlyInsiderCluster,
      category,
      search,
    }),
    [
      mode,
      minUpside,
      minPiotroski,
      minRuleOf40,
      minAltmanZ,
      minSeasonalWr,
      minPatternStars,
      minPatternProb,
      moodFilter,
      onlyInsiderBuys,
      onlyInsiderCluster,
      category,
      search,
    ]
  );

  const rows = useMemo(() => runLocalScreener(filterObj), [filterObj]);
  const activeModeMeta = MODES.find((m) => m.id === mode) ?? MODES[0];

  const targetTabForMode = (): "chart" | "valuation" | "seasonality" | "mood" => {
    if (mode === "valuation" || mode === "breakeven") return "valuation";
    if (mode === "pattern" || mode === "seasonality") return "seasonality";
    if (mode === "mood") return "mood";
    return "chart";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Screeners</h1>
          <p className="mt-1 text-sm text-slate-400">{activeModeMeta.subtitle}</p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => handleSelectMode(mode)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] px-3 py-2 text-xs font-medium text-slate-300 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            data-testid="screener-all-filters-btn"
            className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition cursor-pointer ${
              filtersOpen
                ? "bg-white/10 border-white/20 text-white"
                : "bg-[#12161F] border-white/[0.08] text-slate-300 hover:text-white"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters
          </button>
        </div>
      </div>

      {/* 6 Clean Mode Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectMode(m.id)}
                data-testid={`screener-mode-${m.id}`}
                className={`rounded-full px-4 py-2 text-xs font-medium transition cursor-pointer ${
                  active
                    ? "bg-[#3B82F6] text-white"
                    : "bg-[#12161F] border border-white/[0.08] text-slate-300 hover:text-white hover:border-white/20"
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        {/* Contextual quick toggle pills for Valuation / Mood / Seasonality */}
        {mode === "valuation" && (
          <button
            type="button"
            onClick={() => setMinRuleOf40(minRuleOf40 === "40" ? "" : "40")}
            data-testid="filter-rule40-40"
            className={`rounded-full px-3 py-1.5 text-xs font-medium cursor-pointer transition ${
              minRuleOf40 === "40"
                ? "bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40"
                : "bg-[#12161F] border border-white/[0.08] text-slate-400 hover:text-white"
            }`}
          >
            Rule of 40 ≥ 40%
          </button>
        )}

        {mode === "mood" && (
          <div className="inline-flex items-center rounded-lg bg-[#12161F] border border-white/[0.08] p-0.5 text-xs">
            {(
              [
                { id: "extremes", label: "All Extremes" },
                { id: "panic", label: "Panic (<-70)" },
                { id: "fomo", label: "FOMO (>+70)" },
                { id: "divergence", label: "Divergences" },
                { id: "all", label: "All Assets" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMoodFilter(opt.id)}
                className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                  moodFilter === opt.id ? "bg-white/10 text-white" : "text-slate-400"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Saved Screener Presets */}
      <PresetToolbar
        tool="screener"
        currentConfig={{
          mode,
          minUpside,
          minPiotroski,
          minRuleOf40,
          minAltmanZ,
          minSeasonalWr,
          minPatternStars,
          minPatternProb,
          moodFilter,
          onlyInsiderBuys,
          onlyInsiderCluster,
          category,
        }}
        onApplyConfig={(cfg) => {
          if (typeof cfg.mode === "string") setMode(cfg.mode as ScreenerMode);
          if (typeof cfg.minUpside === "string") setMinUpside(cfg.minUpside);
          if (typeof cfg.minPiotroski === "string") setMinPiotroski(cfg.minPiotroski);
          if (typeof cfg.minRuleOf40 === "string") setMinRuleOf40(cfg.minRuleOf40);
          if (typeof cfg.minAltmanZ === "string") setMinAltmanZ(cfg.minAltmanZ);
          if (typeof cfg.minSeasonalWr === "string") setMinSeasonalWr(cfg.minSeasonalWr);
          if (typeof cfg.minPatternStars === "string") setMinPatternStars(cfg.minPatternStars);
          if (typeof cfg.minPatternProb === "string") setMinPatternProb(cfg.minPatternProb);
          if (typeof cfg.moodFilter === "string") setMoodFilter(cfg.moodFilter as ScreenerFilter["moodFilter"]);
          if (typeof cfg.onlyInsiderBuys === "boolean") setOnlyInsiderBuys(cfg.onlyInsiderBuys);
          if (typeof cfg.onlyInsiderCluster === "boolean") setOnlyInsiderCluster(cfg.onlyInsiderCluster);
          if (typeof cfg.category === "string") setCategory(cfg.category as "all" | MarketCategoryId);
        }}
      />

      {/* Collapsible Filters Drawer */}
      {filtersOpen && (
        <div
          data-testid="screener-filters-drawer"
          className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-300">Advanced Screener Filters</span>
            <button
              type="button"
              onClick={() => setFiltersOpen(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Search</label>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="AAPL, Semis, Singapore..."
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 text-xs text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Asset Class</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as typeof category)}
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 text-xs text-white focus:outline-none focus:border-[#3B82F6]"
              >
                <option value="all">All Asset Classes</option>
                <option value="stocks">Stocks &amp; ETFs</option>
                <option value="indices">Indices</option>
                <option value="bonds">Bonds &amp; Yields</option>
                <option value="forex">Forex</option>
                <option value="crypto">Crypto</option>
                <option value="futures">Futures &amp; Commodities</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Min Fair Value Upside (%)</label>
              <input
                type="number"
                value={minUpside}
                onChange={(e) => setMinUpside(e.target.value)}
                placeholder="15"
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Min Rule of 40 (%)</label>
              <input
                type="number"
                value={minRuleOf40}
                onChange={(e) => setMinRuleOf40(e.target.value)}
                placeholder="40"
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Min Piotroski F-Score</label>
              <input
                type="number"
                min={0}
                max={9}
                value={minPiotroski}
                onChange={(e) => setMinPiotroski(e.target.value)}
                placeholder="7"
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Min Altman Z-Score</label>
              <input
                type="number"
                step="0.5"
                value={minAltmanZ}
                onChange={(e) => setMinAltmanZ(e.target.value)}
                placeholder="3.0"
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Min 30D Seasonal Win (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={minSeasonalWr}
                onChange={(e) => setMinSeasonalWr(e.target.value)}
                placeholder="75"
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Min Pattern Stars (0–5)</label>
              <input
                type="number"
                step="0.5"
                min={0}
                max={5}
                value={minPatternStars}
                onChange={(e) => setMinPatternStars(e.target.value)}
                placeholder="4"
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Min Pattern Probability (%)</label>
              <input
                type="number"
                min={50}
                max={100}
                value={minPatternProb}
                onChange={(e) => setMinPatternProb(e.target.value)}
                placeholder="70"
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <label className="flex items-end pb-2 gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyInsiderBuys}
                onChange={(e) => setOnlyInsiderBuys(e.target.checked)}
                className="accent-[#3B82F6]"
              />
              Recent Form 4 / Congress Buys
            </label>

            <label className="flex items-end pb-2 gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyInsiderCluster}
                onChange={(e) => setOnlyInsiderCluster(e.target.checked)}
                className="accent-[#3B82F6]"
              />
              Insider Cluster Buys Only
            </label>
          </div>
        </div>
      )}

      {/* Results Table */}
      <div className="rounded-xl bg-[#12161F] border border-white/[0.08] overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between text-xs text-slate-400">
          <span>
            <strong data-testid="screener-count" className="text-white font-semibold tabular-nums">
              {rows.length}
            </strong>{" "}
            matching instruments in <span className="text-slate-200 font-medium">{activeModeMeta.label}</span> mode
          </span>
          <span className="hidden sm:inline text-slate-500">Click any row to open Workspace</span>
        </div>

        <div className="overflow-x-auto">
          {mode === "breakeven" ? (
            <table data-testid="screener-table" className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs font-medium text-slate-400">
                  <th className="py-3.5 px-6">Ticker &amp; Company</th>
                  <th className="py-3.5 px-4">Breakeven Quarter</th>
                  <th className="py-3.5 px-4 text-right">Prior Loss Streak</th>
                  <th className="py-3.5 px-4 text-right">Latest Net Income</th>
                  <th className="py-3.5 px-4">Sector &amp; Geography</th>
                  <th className="py-3.5 px-6 text-right">Market Cap</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {rows.map((row) => (
                  <tr
                    key={row.symbol}
                    onClick={() => onSelectSymbol(row.symbol, "valuation")}
                    data-testid={`breakeven-row-${row.ticker}`}
                    className="hover:bg-white/[0.03] transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-6">
                      <div className="font-mono-num font-semibold text-white">{row.symbol}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{row.name}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="rounded-full bg-[#10B981]/15 text-[#10B981] px-2.5 py-0.5 text-xs font-medium">
                        {row.breakevenQuarter} Turnaround
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-amber-400 font-medium">
                      {row.consecutiveLossQuarters} Loss Qtrs
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[#10B981]">
                      +${row.latestNetIncomeM?.toLocaleString()}M
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <div className="text-slate-200">{row.sector}</div>
                      <div className="text-slate-500 mt-0.5">{row.country}</div>
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono-num text-white">
                      ${row.marketCapB.toFixed(1)}B
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table data-testid="screener-table" className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs font-medium text-slate-400">
                  <th className="py-3.5 px-6">Ticker &amp; Name</th>
                  <th className="py-3.5 px-4 text-right">Price</th>
                  <th className="py-3.5 px-4 text-right">
                    {mode === "valuation" ? "Fair Value & R40" : "Fair Value"}
                  </th>
                  <th className="py-3.5 px-4 text-right">Pattern Rating</th>
                  <th className="py-3.5 px-4 text-right">30D Seasonality</th>
                  <th className="py-3.5 px-4 text-right">Market Mood</th>
                  <th className="py-3.5 px-6 text-right">
                    {mode === "combo" ? "Combo Alignment" : "Signal"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {rows.map((row) => (
                  <tr
                    key={row.symbol}
                    onClick={() => onSelectSymbol(row.symbol, targetTabForMode())}
                    className="hover:bg-white/[0.03] transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-6">
                      <div className="font-mono-num font-semibold text-white">{row.symbol}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{row.name}</div>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono-num">
                      <div className="text-white">{formatPrice(row.price, row.category)}</div>
                      <div
                        className={`text-xs mt-0.5 ${
                          row.change1dPct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                        }`}
                      >
                        {formatSignedPct(row.change1dPct)}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono-num">
                      {row.upsidePct !== null ? (
                        <>
                          <div
                            className={`font-semibold ${
                              row.upsidePct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                            }`}
                          >
                            {formatSignedPct(row.upsidePct, 1)}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {row.ruleOf40 !== null
                              ? `R40 ${row.ruleOf40.toFixed(0)}% · F ${row.piotroskiScore}/9`
                              : `FV $${row.fairValue?.toFixed(2)}`}
                          </div>
                        </>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono-num">
                      <div className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                        <Star className="w-3.5 h-3.5 fill-amber-400" />
                        {row.patternStars.toFixed(1)}
                      </div>
                      <div
                        className={`text-xs mt-0.5 ${
                          row.patternDirection === "Bullish"
                            ? "text-[#10B981]"
                            : row.patternDirection === "Bearish"
                            ? "text-[#F43F5E]"
                            : "text-slate-400"
                        }`}
                      >
                        {row.patternDirection} {row.patternDominantProb.toFixed(0)}%
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono-num">
                      <div
                        className={`font-semibold ${
                          row.seasonal30dWinRate >= 75 ? "text-[#10B981]" : "text-white"
                        }`}
                      >
                        {row.seasonal30dWinRate.toFixed(0)}% Win
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Avg {formatSignedPct(row.seasonal30dAvgReturn)}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono-num">
                      <div
                        className={`font-semibold ${
                          row.mmmScore <= -50
                            ? "text-[#10B981]"
                            : row.mmmScore >= 50
                            ? "text-[#F43F5E]"
                            : "text-slate-200"
                        }`}
                      >
                        {row.mmmScore > 0 ? "+" : ""}
                        {row.mmmScore.toFixed(0)}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {row.mmmDivergence ? row.mmmDivergence.replace(" Divergence", " Div") : row.mmmZone}
                      </div>
                    </td>

                    <td className="py-3.5 px-6 text-right">
                      {mode === "combo" ? (
                        <div className="inline-flex flex-col items-end">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold font-mono-num ${
                              row.comboScore >= 70
                                ? "bg-[#10B981]/15 text-[#10B981]"
                                : "bg-white/[0.06] text-slate-300"
                            }`}
                          >
                            {row.comboScore}/100
                          </span>
                          {row.comboSignals.length > 0 && (
                            <span className="text-[11px] text-slate-500 mt-1 truncate max-w-[180px]">
                              {row.comboSignals.slice(0, 2).join(" · ")}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                            row.smartMoneyTone === "emerald"
                              ? "bg-[#10B981]/15 text-[#10B981]"
                              : row.smartMoneyTone === "rose"
                              ? "bg-[#F43F5E]/15 text-[#F43F5E]"
                              : "bg-white/[0.06] text-slate-300"
                          }`}
                        >
                          {row.smartMoneyLabel}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
