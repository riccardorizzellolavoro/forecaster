"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpDown, Filter, RotateCcw, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import type { ScreenerResponse } from "@/lib/types";
import { formatCompactUsd, formatPrice, formatSignedPct } from "@/lib/utils";

export default function ScreenerPage() {
  const [minUpside, setMinUpside] = useState<string>("");
  const [minPiotroski, setMinPiotroski] = useState<string>("");
  const [minSeasonalWr, setMinSeasonalWr] = useState<string>("");
  const [onlyInsiderBuys, setOnlyInsiderBuys] = useState<boolean>(false);
  const [assetClass, setAssetClass] = useState<string>("all");
  const [search, setSearch] = useState<string>("");
  const [sortBy, setSortBy] = useState<string>("upside_pct");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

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
        sort_by: sortBy,
        sort_dir: sortDir,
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
  }, [minUpside, minPiotroski, minSeasonalWr, onlyInsiderBuys, assetClass, search, sortBy, sortDir]);

  const applyHighConvictionPreset = () => {
    setMinUpside("20");
    setMinPiotroski("7");
    setMinSeasonalWr("75");
    setOnlyInsiderBuys(true);
    setAssetClass("equity");
  };

  const resetFilters = () => {
    setMinUpside("");
    setMinPiotroski("");
    setMinSeasonalWr("");
    setOnlyInsiderBuys(false);
    setAssetClass("all");
    setSearch("");
  };

  const toggleSort = (col: string) => {
    if (sortBy === col) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortBy(col);
      setSortDir("desc");
    }
  };

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
            Multi-Asset Quantitative Screener
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Server-side filtering across Fair Value upside, Piotroski F-Score, upcoming 30-day seasonal win rate, and SEC Form 4 insider buying
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={applyHighConvictionPreset}
            data-testid="screener-preset-btn"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#5C9CE6] hover:bg-[#498AD8] px-4 py-2 text-xs font-bold text-white shadow transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Quant Alpha Preset (&gt;20% Upside • Pio ≥7 • 30D &gt;75% • Insider Buys)
          </button>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F1624] hover:bg-slate-800 border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl bg-[#0F1624] border border-slate-800 p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 items-end">
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
            Search Asset
          </label>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="AAPL, Semis, Gold..."
            className="w-full rounded-lg bg-[#090D16] border border-slate-700 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#5C9CE6]"
          />
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
            Asset Class
          </label>
          <select
            value={assetClass}
            onChange={(e) => setAssetClass(e.target.value)}
            className="w-full rounded-lg bg-[#090D16] border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#5C9CE6]"
          >
            <option value="all">All Multi-Asset</option>
            <option value="equity">Equities</option>
            <option value="forex">Forex</option>
            <option value="crypto">Crypto</option>
            <option value="commodity">Commodities</option>
            <option value="index">Indices</option>
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
            Min Fair Value Upside (%)
          </label>
          <input
            type="number"
            value={minUpside}
            onChange={(e) => setMinUpside(e.target.value)}
            placeholder="e.g. 20"
            className="w-full rounded-lg bg-[#090D16] border border-slate-700 px-3 py-2 font-mono-num text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#5C9CE6]"
          />
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
            Min Piotroski F-Score
          </label>
          <input
            type="number"
            min={0}
            max={9}
            value={minPiotroski}
            onChange={(e) => setMinPiotroski(e.target.value)}
            placeholder="e.g. 7"
            className="w-full rounded-lg bg-[#090D16] border border-slate-700 px-3 py-2 font-mono-num text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#5C9CE6]"
          />
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
            Min 30D Seasonal Win (%)
          </label>
          <input
            type="number"
            min={0}
            max={100}
            value={minSeasonalWr}
            onChange={(e) => setMinSeasonalWr(e.target.value)}
            placeholder="e.g. 75"
            className="w-full rounded-lg bg-[#090D16] border border-slate-700 px-3 py-2 font-mono-num text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#5C9CE6]"
          />
        </div>

        <label className="flex items-center gap-2 rounded-lg bg-[#090D16] border border-slate-700 px-3 py-2 cursor-pointer min-h-[36px]">
          <input
            type="checkbox"
            checked={onlyInsiderBuys}
            onChange={(e) => setOnlyInsiderBuys(e.target.checked)}
            className="accent-[#5C9CE6] shrink-0"
          />
          <span className="text-xs font-bold text-slate-200 whitespace-nowrap">Recent Insider Buys Only</span>
        </label>
      </div>

      {/* Results Table */}
      <div className="rounded-2xl bg-[#0F1624] border border-slate-800 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-300 flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-[#5C9CE6]" />
            Showing <span className="font-mono-num text-white">{data?.total ?? 0}</span> matching instruments
          </span>
          {loading && <span className="text-[11px] text-[#7CB5F5]">Screening server-side...</span>}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400 bg-[#0B111E]">
                <th className="py-3 px-4">Asset</th>
                <th className="py-3 px-3 text-right">
                  <button type="button" onClick={() => toggleSort("price")} className="inline-flex items-center gap-1 hover:text-white cursor-pointer">
                    Price <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">Fair Value</th>
                <th className="py-3 px-3 text-right">
                  <button type="button" onClick={() => toggleSort("upside_pct")} className="inline-flex items-center gap-1 hover:text-white cursor-pointer">
                    Upside % <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button type="button" onClick={() => toggleSort("piotroski_score")} className="inline-flex items-center gap-1 hover:text-white cursor-pointer">
                    Piotroski <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button type="button" onClick={() => toggleSort("upcoming_30d_win_rate")} className="inline-flex items-center gap-1 hover:text-white cursor-pointer">
                    Next 30D Win% <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button type="button" onClick={() => toggleSort("recent_insider_buys_90d")} className="inline-flex items-center gap-1 hover:text-white cursor-pointer">
                    Insider Buys <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3">COT Signal</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {(data?.rows ?? []).map((row) => (
                <tr key={row.ticker} className="hover:bg-slate-900/50 transition">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num font-extrabold text-white">{row.ticker}</span>
                      <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                        {row.asset_class}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate max-w-[180px]">
                      {row.name}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num">
                    <div className="font-bold text-white">{formatPrice(row.price, row.asset_class)}</div>
                    <div
                      className={`text-[10px] ${
                        row.change_1d_pct >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {formatSignedPct(row.change_1d_pct)}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num text-slate-200 font-semibold">
                    {row.fair_value !== null ? `$${row.fair_value.toFixed(2)}` : "—"}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num font-extrabold">
                    {row.upside_pct !== null ? (
                      <span
                        className={
                          row.upside_pct >= 20
                            ? "text-emerald-400"
                            : row.upside_pct >= 0
                            ? "text-[#7CB5F5]"
                            : "text-rose-400"
                        }
                      >
                        {formatSignedPct(row.upside_pct, 1)}
                      </span>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num">
                    {row.piotroski_score !== null ? (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          row.piotroski_score >= 7
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        {row.piotroski_score}/9
                      </span>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num">
                    <div
                      className={`font-bold ${
                        row.upcoming_30d_win_rate >= 75 ? "text-emerald-400" : "text-slate-200"
                      }`}
                    >
                      {row.upcoming_30d_win_rate.toFixed(1)}%
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Avg {formatSignedPct(row.upcoming_30d_avg_return)}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num">
                    {row.recent_insider_buys_90d > 0 ? (
                      <div>
                        <span className="font-bold text-emerald-400">
                          {row.recent_insider_buys_90d} buys
                        </span>
                        <div className="text-[10px] text-slate-400">
                          {formatCompactUsd(row.recent_insider_buy_value_usd)}
                        </div>
                      </div>
                    ) : (
                      <span className="text-slate-500">0</span>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    {row.cot_signal ? (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          row.cot_signal === "Bullish Extreme"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : row.cot_signal === "Bearish Extreme"
                            ? "bg-rose-500/15 text-rose-400"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {row.cot_signal}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <Link
                        href={`/terminal/valuation/${encodeURIComponent(row.ticker)}`}
                        className="rounded-md bg-slate-800 hover:bg-[#5C9CE6] text-[11px] font-bold text-slate-200 hover:text-white px-2.5 py-1 transition"
                      >
                        Valuation
                      </Link>
                      <Link
                        href={`/terminal/seasonality/${encodeURIComponent(row.ticker)}`}
                        className="rounded-md bg-slate-800 hover:bg-emerald-600 text-[11px] font-bold text-slate-200 hover:text-white px-2.5 py-1 transition"
                      >
                        Seasonality
                      </Link>
                    </div>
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
