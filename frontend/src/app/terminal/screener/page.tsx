"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { api } from "@/lib/api";
import type { ScreenerResponse, ScreenerRow } from "@/lib/types";
import { formatPrice, formatSignedPct } from "@/lib/utils";

type PresetId = "undervalued_quality" | "strong_seasonality" | "insider_buying" | null;

function deriveSmartMoneyPill(row: ScreenerRow): { label: string; tone: "emerald" | "rose" | "neutral" } {
  if (row.recent_insider_buys_90d >= 2) {
    return { label: "Bullish Insider Cluster", tone: "emerald" };
  }
  if (row.recent_insider_buys_90d === 1) {
    return { label: "Insider Buying", tone: "emerald" };
  }
  if (row.cot_signal === "Bullish Extreme") {
    return { label: "Bullish COT Extreme", tone: "emerald" };
  }
  if (row.cot_signal === "Bearish Extreme") {
    return { label: "Crowded Speculators", tone: "rose" };
  }
  return { label: "Neutral COT", tone: "neutral" };
}

export default function ScreenerPage() {
  const router = useRouter();
  const [activePreset, setActivePreset] = useState<PresetId>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [minUpside, setMinUpside] = useState<string>("");
  const [minPiotroski, setMinPiotroski] = useState<string>("");
  const [minSeasonalWr, setMinSeasonalWr] = useState<string>("");
  const [onlyInsiderBuys, setOnlyInsiderBuys] = useState<boolean>(false);
  const [assetClass, setAssetClass] = useState<string>("all");
  const [search, setSearch] = useState<string>("");

  const [data, setData] = useState<ScreenerResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .getScreener({
        min_upside: minUpside !== "" ? Number(minUpside) : null,
        min_piotroski: minPiotroski !== "" ? Number(minPiotroski) : null,
        min_seasonal_win_rate: minSeasonalWr !== "" ? Number(minSeasonalWr) : null,
        only_insider_buys: onlyInsiderBuys,
        asset_class: assetClass,
        search,
        sort_by: "upside_pct",
        sort_dir: "desc",
      })
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [minUpside, minPiotroski, minSeasonalWr, onlyInsiderBuys, assetClass, search]);

  const clearAll = () => {
    setActivePreset(null);
    setMinUpside("");
    setMinPiotroski("");
    setMinSeasonalWr("");
    setOnlyInsiderBuys(false);
    setAssetClass("all");
    setSearch("");
  };

  const togglePreset = (preset: Exclude<PresetId, null>) => {
    if (activePreset === preset) {
      clearAll();
      return;
    }
    setActivePreset(preset);
    setSearch("");
    if (preset === "undervalued_quality") {
      setMinUpside("20");
      setMinPiotroski("7");
      setMinSeasonalWr("");
      setOnlyInsiderBuys(false);
      setAssetClass("equity");
    } else if (preset === "strong_seasonality") {
      setMinUpside("");
      setMinPiotroski("");
      setMinSeasonalWr("75");
      setOnlyInsiderBuys(false);
      setAssetClass("all");
    } else if (preset === "insider_buying") {
      setMinUpside("");
      setMinPiotroski("");
      setMinSeasonalWr("");
      setOnlyInsiderBuys(true);
      setAssetClass("equity");
    }
  };

  const presets: Array<{ id: Exclude<PresetId, null>; label: string }> = [
    { id: "undervalued_quality", label: "Undervalued + High Quality" },
    { id: "strong_seasonality", label: "Strong Upcoming Seasonality (>75% Win Rate)" },
    { id: "insider_buying", label: "Recent Insider Buying" },
  ];

  const hasCustomFilters =
    minUpside !== "" ||
    minPiotroski !== "" ||
    minSeasonalWr !== "" ||
    onlyInsiderBuys ||
    assetClass !== "all" ||
    search !== "";

  return (
    <div className="space-y-6">
      {/* Calm Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Discover</h1>
          <p className="mt-1 text-sm text-slate-400">
            Select a preset to surface undervalued, seasonally favored, or insider-backed ideas.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {hasCustomFilters && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] px-3 py-2 text-xs font-medium text-slate-300 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}

          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            data-testid="screener-filters-toggle"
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

      {/* 3 One-Click Preset Pills */}
      <div className="flex flex-wrap items-center gap-2.5">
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

      {/* Progressive-Disclosure Filters Panel (Hidden by Default) */}
      {filtersOpen && (
        <div
          data-testid="screener-filters-panel"
          className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-300">Custom Filter Parameters</span>
            <button
              type="button"
              onClick={() => setFiltersOpen(false)}
              aria-label="Close filters"
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Search</label>
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setActivePreset(null);
                  setSearch(e.target.value);
                }}
                placeholder="Ticker or sector..."
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Asset Class</label>
              <select
                value={assetClass}
                onChange={(e) => {
                  setActivePreset(null);
                  setAssetClass(e.target.value);
                }}
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 text-xs text-white focus:outline-none focus:border-[#3B82F6]"
              >
                <option value="all">All Assets</option>
                <option value="equity">Equities</option>
                <option value="forex">Forex</option>
                <option value="crypto">Crypto</option>
                <option value="commodity">Commodities</option>
                <option value="index">Indices</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Min Fair Value Upside (%)</label>
              <input
                type="number"
                value={minUpside}
                onChange={(e) => {
                  setActivePreset(null);
                  setMinUpside(e.target.value);
                }}
                placeholder="20"
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 font-mono-num text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Min Piotroski F-Score</label>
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
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 font-mono-num text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Min 30D Win Rate (%)</label>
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
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 font-mono-num text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div className="flex items-end">
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 py-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyInsiderBuys}
                  onChange={(e) => {
                    setActivePreset(null);
                    setOnlyInsiderBuys(e.target.checked);
                  }}
                  className="accent-[#3B82F6]"
                />
                Recent Insider Buying Only
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Clean 5-Column Results Table */}
      <div className="rounded-xl bg-[#12161F] border border-white/[0.08] overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between text-xs text-slate-400">
          <span>
            <strong className="text-white font-semibold tabular-nums">{data?.total ?? 0}</strong>{" "}
            matching assets
          </span>
          {loading && <span>Updating...</span>}
        </div>

        <div className="overflow-x-auto">
          <table data-testid="screener-table" className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs font-medium text-slate-400">
                <th className="py-3.5 px-6">Ticker &amp; Name</th>
                <th className="py-3.5 px-6 text-right">Price</th>
                <th className="py-3.5 px-6 text-right">Fair Value Upside</th>
                <th className="py-3.5 px-6 text-right">30D Seasonality</th>
                <th className="py-3.5 px-6 text-right">Smart Money Signal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {(data?.rows ?? []).map((row) => {
                const sm = deriveSmartMoneyPill(row);
                return (
                  <tr
                    key={row.ticker}
                    onClick={() => router.push(`/terminal/${encodeURIComponent(row.ticker)}`)}
                    className="hover:bg-white/[0.03] transition-colors cursor-pointer"
                  >
                    <td className="py-4 px-6">
                      <div className="font-mono-num font-semibold text-white">{row.ticker}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{row.name}</div>
                    </td>

                    <td className="py-4 px-6 text-right font-mono-num">
                      <div className="font-medium text-white">
                        {formatPrice(row.price, row.asset_class)}
                      </div>
                      <div
                        className={`text-xs mt-0.5 ${
                          row.change_1d_pct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                        }`}
                      >
                        {formatSignedPct(row.change_1d_pct)}
                      </div>
                    </td>

                    <td className="py-4 px-6 text-right font-mono-num">
                      {row.upside_pct !== null ? (
                        <>
                          <div
                            className={`font-semibold ${
                              row.upside_pct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                            }`}
                          >
                            {formatSignedPct(row.upside_pct, 1)}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            Target ${row.fair_value?.toFixed(2)}
                          </div>
                        </>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>

                    <td className="py-4 px-6 text-right font-mono-num">
                      <div
                        className={`font-semibold ${
                          row.upcoming_30d_win_rate >= 75 ? "text-[#10B981]" : "text-white"
                        }`}
                      >
                        {row.upcoming_30d_win_rate.toFixed(0)}% Win
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Avg {formatSignedPct(row.upcoming_30d_avg_return)}
                      </div>
                    </td>

                    <td className="py-4 px-6 text-right">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${
                          sm.tone === "emerald"
                            ? "bg-[#10B981]/15 text-[#10B981]"
                            : sm.tone === "rose"
                            ? "bg-[#F43F5E]/15 text-[#F43F5E]"
                            : "bg-white/[0.06] text-slate-300"
                        }`}
                      >
                        {sm.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
