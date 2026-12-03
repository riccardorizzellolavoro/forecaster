"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw, SlidersHorizontal, X } from "lucide-react";
import type { MarketCategoryId } from "@/lib/markets";
import { runLocalScreener, type ScreenerFilter } from "@/lib/quant/screener";
import { formatPrice, formatSignedPct } from "@/lib/utils";

type PresetId = "undervalued_quality" | "strong_seasonality" | "insider_cluster" | null;

interface ScreenerViewProps {
  onSelectSymbol: (symbol: string, tab?: "chart" | "valuation" | "seasonality" | "smart-money") => void;
}

export function ScreenerView({ onSelectSymbol }: ScreenerViewProps) {
  const [activePreset, setActivePreset] = useState<PresetId>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [minUpside, setMinUpside] = useState("");
  const [minPiotroski, setMinPiotroski] = useState("");
  const [minAltmanZ, setMinAltmanZ] = useState("");
  const [minSeasonalWr, setMinSeasonalWr] = useState("");
  const [onlyInsiderBuys, setOnlyInsiderBuys] = useState(false);
  const [onlyInsiderCluster, setOnlyInsiderCluster] = useState(false);
  const [category, setCategory] = useState<"all" | MarketCategoryId>("all");
  const [search, setSearch] = useState("");

  const clearAll = () => {
    setActivePreset(null);
    setMinUpside("");
    setMinPiotroski("");
    setMinAltmanZ("");
    setMinSeasonalWr("");
    setOnlyInsiderBuys(false);
    setOnlyInsiderCluster(false);
    setCategory("all");
    setSearch("");
  };

  const togglePreset = (preset: Exclude<PresetId, null>) => {
    if (activePreset === preset) {
      clearAll();
      return;
    }
    setActivePreset(preset);
    setSearch("");
    setMinAltmanZ("");
    if (preset === "undervalued_quality") {
      setMinUpside("20");
      setMinPiotroski("7");
      setMinSeasonalWr("");
      setOnlyInsiderBuys(false);
      setOnlyInsiderCluster(false);
      setCategory("stocks");
    } else if (preset === "strong_seasonality") {
      setMinUpside("");
      setMinPiotroski("");
      setMinSeasonalWr("75");
      setOnlyInsiderBuys(false);
      setOnlyInsiderCluster(false);
      setCategory("all");
    } else if (preset === "insider_cluster") {
      setMinUpside("");
      setMinPiotroski("");
      setMinSeasonalWr("");
      setOnlyInsiderBuys(true);
      setOnlyInsiderCluster(true);
      setCategory("stocks");
    }
  };

  const filterObj: ScreenerFilter = useMemo(
    () => ({
      minUpsidePct: minUpside !== "" ? Number(minUpside) : null,
      minPiotroski: minPiotroski !== "" ? Number(minPiotroski) : null,
      minAltmanZ: minAltmanZ !== "" ? Number(minAltmanZ) : null,
      minSeasonalWinRate: minSeasonalWr !== "" ? Number(minSeasonalWr) : null,
      onlyInsiderBuys,
      onlyInsiderCluster,
      category,
      search,
    }),
    [minUpside, minPiotroski, minAltmanZ, minSeasonalWr, onlyInsiderBuys, onlyInsiderCluster, category, search]
  );

  const rows = useMemo(() => runLocalScreener(filterObj), [filterObj]);

  const hasFilters =
    minUpside !== "" ||
    minPiotroski !== "" ||
    minAltmanZ !== "" ||
    minSeasonalWr !== "" ||
    onlyInsiderBuys ||
    onlyInsiderCluster ||
    category !== "all" ||
    search !== "";

  const presets: Array<{ id: Exclude<PresetId, null>; label: string }> = [
    { id: "undervalued_quality", label: "Undervalued + High Quality" },
    { id: "strong_seasonality", label: "Strong Upcoming Seasonality (>75% Win Rate)" },
    { id: "insider_cluster", label: "Insider Cluster Buys" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Multi-Asset Screener
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Filter all 6 asset classes locally by Fair Value upside, Piotroski F-Score, Altman Z,
            30D seasonality, and insider clusters.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {hasFilters && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] px-3 py-2 text-xs font-medium text-slate-300 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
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
            All Filters
          </button>
        </div>
      </div>

      {/* 3 One-Click Preset Pills */}
      <div className="flex flex-wrap gap-2.5">
        {presets.map((p) => {
          const active = activePreset === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => togglePreset(p.id)}
              data-testid={`preset-${p.id}`}
              className={`rounded-full px-4 py-2 text-xs font-medium transition cursor-pointer ${
                active
                  ? "bg-[#3B82F6] text-white"
                  : "bg-[#12161F] border border-white/[0.08] text-slate-300 hover:text-white hover:border-white/20"
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Collapsible All Filters Panel */}
      {filtersOpen && (
        <div
          data-testid="screener-filters-drawer"
          className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-300">All Screener Filters</span>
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
                onChange={(e) => {
                  setActivePreset(null);
                  setSearch(e.target.value);
                }}
                placeholder="AAPL, Semis, Gold..."
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 text-xs text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Asset Class</label>
              <select
                value={category}
                onChange={(e) => {
                  setActivePreset(null);
                  setCategory(e.target.value as typeof category);
                }}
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
                onChange={(e) => {
                  setActivePreset(null);
                  setMinUpside(e.target.value);
                }}
                placeholder="20"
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
                onChange={(e) => {
                  setActivePreset(null);
                  setMinPiotroski(e.target.value);
                }}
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
                onChange={(e) => {
                  setActivePreset(null);
                  setMinAltmanZ(e.target.value);
                }}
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
                onChange={(e) => {
                  setActivePreset(null);
                  setMinSeasonalWr(e.target.value);
                }}
                placeholder="75"
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <label className="flex items-end pb-2 gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyInsiderBuys}
                onChange={(e) => {
                  setActivePreset(null);
                  setOnlyInsiderBuys(e.target.checked);
                }}
                className="accent-[#3B82F6]"
              />
              Recent Form 4 / Congress Buys
            </label>

            <label className="flex items-end pb-2 gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyInsiderCluster}
                onChange={(e) => {
                  setActivePreset(null);
                  setOnlyInsiderCluster(e.target.checked);
                }}
                className="accent-[#3B82F6]"
              />
              Insider Cluster Buys Only
            </label>
          </div>
        </div>
      )}

      {/* Results Table */}
      <div className="rounded-xl bg-[#12161F] border border-white/[0.08] overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.08] text-xs text-slate-400">
          <strong className="text-white font-semibold tabular-nums">{rows.length}</strong> matching
          instruments
        </div>

        <div className="overflow-x-auto">
          <table data-testid="screener-table" className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs font-medium text-slate-400">
                <th className="py-3.5 px-6">Ticker &amp; Name</th>
                <th className="py-3.5 px-4 text-right">Price</th>
                <th className="py-3.5 px-4 text-right">Fair Value Upside</th>
                <th className="py-3.5 px-4 text-right">Quality (F / Z)</th>
                <th className="py-3.5 px-4 text-right">30D Seasonality</th>
                <th className="py-3.5 px-6 text-right">Smart Money Signal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {rows.map((row) => (
                <tr
                  key={row.symbol}
                  onClick={() => onSelectSymbol(row.symbol, "chart")}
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
                          FV ${row.fairValue?.toFixed(2)}
                        </div>
                      </>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </td>

                  <td className="py-3.5 px-4 text-right font-mono-num">
                    {row.piotroskiScore !== null ? (
                      <>
                        <div className="text-white">{row.piotroskiScore}/9</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Z {row.altmanZ?.toFixed(1)}
                        </div>
                      </>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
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

                  <td className="py-3.5 px-6 text-right">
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
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
