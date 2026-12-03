"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { CalendarRange, CheckCircle2, MousePointerClick, XCircle } from "lucide-react";
import { SeasonalityChart } from "@/components/charts/SeasonalityChart";
import { api } from "@/lib/api";
import type { SeasonalityResponse } from "@/lib/types";
import { formatPrice, formatSignedPct } from "@/lib/utils";

const SEASONAL_TICKERS = ["AAPL", "NVDA", "MSFT", "EURUSD", "BTCUSD", "GC=F", "GOOGL", "AMZN", "ES=F", "CL=F"];

const PRESET_WINDOWS = [
  { label: "Nov 15 – Dec 31", start: 319, end: 365 },
  { label: "Jan 01 – Mar 31", start: 1, end: 90 },
  { label: "Apr 01 – Jun 30", start: 91, end: 181 },
  { label: "Jul 01 – Sep 15", start: 182, end: 258 },
  { label: "Oct 01 – Dec 31", start: 274, end: 365 },
];

export default function SeasonalityPage() {
  const params = useParams<{ ticker: string }>();
  const router = useRouter();
  const ticker = decodeURIComponent(params.ticker || "AAPL").toUpperCase();

  const [startDoy, setStartDoy] = useState(319); // Nov 15
  const [endDoy, setEndDoy] = useState(365);     // Dec 31
  const [horizon, setHorizon] = useState<10 | 20 | 30>(20);
  const [visibleHorizons, setVisibleHorizons] = useState({
    y10: true,
    y20: true,
    y30: true,
  });

  const [data, setData] = useState<SeasonalityResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .getSeasonality(ticker, startDoy, endDoy, horizon)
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
  }, [ticker, startDoy, endDoy, horizon]);

  const handleRangeSelect = useCallback((s: number, e: number) => {
    setStartDoy(s);
    setEndDoy(e);
  }, []);

  const win = data?.selected_window;

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
            {ticker} — 30-Year Detrended Seasonality &amp; Cycle Engine
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {data?.instrument.name || "Loading..."} • Drift-removed 10Y, 20Y &amp; 30Y seasonal curves with interactive drag-window backtesting
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {SEASONAL_TICKERS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => router.push(`/terminal/seasonality/${encodeURIComponent(t)}`)}
              className={`font-mono-num text-[11px] font-bold px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                t === ticker
                  ? "bg-emerald-600 border-emerald-500 text-white"
                  : "bg-[#0F1624] border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Controls Bar: Presets + Curve Toggles + Backtest Lookback */}
      <div className="rounded-2xl bg-[#0F1624] border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5 mr-1">
            <CalendarRange className="w-3.5 h-3.5 text-emerald-400" />
            Windows:
          </span>
          {PRESET_WINDOWS.map((p) => {
            const active = startDoy === p.start && endDoy === p.end;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setStartDoy(p.start);
                  setEndDoy(p.end);
                }}
                className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition cursor-pointer ${
                  active
                    ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                    : "bg-[#090D16] border-slate-800 text-slate-300 hover:border-slate-600"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Curve visibility toggles */}
          <div className="flex items-center gap-2 text-xs">
            {[
              { key: "y10" as const, label: "10Y", color: "text-[#5C9CE6]" },
              { key: "y20" as const, label: "20Y", color: "text-emerald-400" },
              { key: "y30" as const, label: "30Y", color: "text-amber-400" },
            ].map((item) => (
              <label
                key={item.key}
                className="inline-flex items-center gap-1.5 bg-[#090D16] border border-slate-800 rounded-lg px-2.5 py-1 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={visibleHorizons[item.key]}
                  onChange={() =>
                    setVisibleHorizons((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                  }
                  className="accent-[#5C9CE6]"
                />
                <span className={`font-mono-num font-bold ${item.color}`}>{item.label}</span>
              </label>
            ))}
          </div>

          {/* Backtest Lookback Horizon */}
          <div className="flex items-center gap-1 bg-[#090D16] border border-slate-800 rounded-lg p-1">
            {([10, 20, 30] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHorizon(h)}
                className={`px-2.5 py-1 rounded-md font-mono-num text-xs font-bold transition cursor-pointer ${
                  horizon === h ? "bg-[#5C9CE6] text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                {h}Y Stats
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Interactive Detrended Seasonality Chart */}
      <div className="rounded-2xl bg-[#0F1624] border border-slate-800 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-white">
              Detrended Annualized Seasonal Curves ({ticker})
            </h2>
            <p className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
              <MousePointerClick className="w-3.5 h-3.5 text-[#5C9CE6]" />
              Drag horizontally anywhere on the chart to select a custom date window and recalculate win rate &amp; drawdown live
            </p>
          </div>
          {win && (
            <span
              data-testid="selected-seasonal-window"
              className="font-mono-num text-xs font-bold px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300"
            >
              Active Window: {win.start_label} → {win.end_label} ({win.sample_years} yrs)
            </span>
          )}
        </div>

        {loading && !data ? (
          <div className="h-[380px] rounded-xl bg-[#0B111E] animate-pulse flex items-center justify-center text-xs text-slate-500">
            Computing 30-year detrended seasonal matrix...
          </div>
        ) : data ? (
          <SeasonalityChart
            curves={data.curves}
            startDoy={startDoy}
            endDoy={endDoy}
            visibleHorizons={visibleHorizons}
            onRangeSelect={handleRangeSelect}
          />
        ) : null}

        {/* Fine-Grained Date Sliders */}
        {data && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800/70">
            <div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                <span>Window Start Date</span>
                <span className="font-mono-num font-bold text-white">
                  {data.curves[startDoy - 1]?.date_label}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={360}
                value={startDoy}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setStartDoy(v);
                  if (v >= endDoy) setEndDoy(Math.min(365, v + 5));
                }}
                className="w-full accent-[#5C9CE6]"
              />
            </div>
            <div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                <span>Window End Date</span>
                <span className="font-mono-num font-bold text-white">
                  {data.curves[endDoy - 1]?.date_label}
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={365}
                value={endDoy}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setEndDoy(v);
                  if (v <= startDoy) setStartDoy(Math.max(1, v - 5));
                }}
                className="w-full accent-emerald-400"
              />
            </div>
          </div>
        )}
      </div>

      {/* Backtest Window Summary KPI Cards */}
      {win && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="rounded-xl bg-[#0F1624] border border-slate-800 p-4">
            <div className="text-[11px] text-slate-400">Historical Win Rate</div>
            <div
              data-testid="seasonal-win-rate"
              className={`font-mono-num text-2xl font-black mt-1 ${
                win.win_rate_pct >= 65
                  ? "text-emerald-400"
                  : win.win_rate_pct >= 50
                  ? "text-amber-300"
                  : "text-rose-400"
              }`}
            >
              {win.win_rate_pct.toFixed(1)}%
            </div>
          </div>
          <div className="rounded-xl bg-[#0F1624] border border-slate-800 p-4">
            <div className="text-[11px] text-slate-400">Average Return</div>
            <div
              className={`font-mono-num text-2xl font-black mt-1 ${
                win.avg_return_pct >= 0 ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {formatSignedPct(win.avg_return_pct)}
            </div>
          </div>
          <div className="rounded-xl bg-[#0F1624] border border-slate-800 p-4">
            <div className="text-[11px] text-slate-400">Median Return</div>
            <div className="font-mono-num text-2xl font-black text-white mt-1">
              {formatSignedPct(win.median_return_pct)}
            </div>
          </div>
          <div className="rounded-xl bg-[#0F1624] border border-slate-800 p-4">
            <div className="text-[11px] text-slate-400">Avg Max Drawdown</div>
            <div className="font-mono-num text-2xl font-black text-amber-400 mt-1">
              {win.avg_max_drawdown_pct.toFixed(2)}%
            </div>
          </div>
          <div className="rounded-xl bg-[#0F1624] border border-slate-800 p-4">
            <div className="text-[11px] text-slate-400">Best / Worst Year</div>
            <div className="font-mono-num text-sm font-extrabold mt-2">
              <span className="text-emerald-400">{formatSignedPct(win.best_return_pct, 1)}</span>
              <span className="text-slate-600 mx-1">/</span>
              <span className="text-rose-400">{formatSignedPct(win.worst_return_pct, 1)}</span>
            </div>
          </div>
          <div className="rounded-xl bg-[#0F1624] border border-slate-800 p-4">
            <div className="text-[11px] text-slate-400">Return / Vol Ratio</div>
            <div className="font-mono-num text-2xl font-black text-[#5C9CE6] mt-1">
              {win.sharpe_proxy.toFixed(2)}
            </div>
          </div>
        </div>
      )}

      {/* Year-by-Year Historical Breakdown Table */}
      {win && (
        <div className="rounded-2xl bg-[#0F1624] border border-slate-800 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-white">
              Year-by-Year Breakdown ({win.start_label} – {win.end_label})
            </h2>
            <span className="text-xs text-slate-400">
              {win.sample_years} trailing calendar observations
            </span>
          </div>

          <div className="overflow-x-auto max-h-[420px] overflow-y-auto terminal-scroll">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#0F1624]">
                <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 pr-3">Year</th>
                  <th className="py-2.5 px-3">Entry Date</th>
                  <th className="py-2.5 px-3">Exit Date</th>
                  <th className="py-2.5 px-3 text-right">Entry Price</th>
                  <th className="py-2.5 px-3 text-right">Exit Price</th>
                  <th className="py-2.5 px-3 text-right">Window Return</th>
                  <th className="py-2.5 px-3 text-right">Max Drawdown</th>
                  <th className="py-2.5 pl-3 text-right">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {win.yearly_breakdown.map((row) => (
                  <tr key={row.year} className="hover:bg-slate-900/50">
                    <td className="py-2.5 pr-3 font-mono-num font-extrabold text-white">
                      {row.year}
                    </td>
                    <td className="py-2.5 px-3 font-mono-num text-slate-300">{row.start_date}</td>
                    <td className="py-2.5 px-3 font-mono-num text-slate-300">{row.end_date}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num text-slate-300">
                      {formatPrice(row.start_price, data?.instrument.asset_class)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num text-white font-semibold">
                      {formatPrice(row.end_price, data?.instrument.asset_class)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono-num font-bold ${
                        row.return_pct >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {formatSignedPct(row.return_pct)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num text-amber-400">
                      {row.max_drawdown_pct.toFixed(2)}%
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      {row.profitable ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 text-emerald-400 px-2 py-0.5 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" /> WIN
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 text-rose-400 px-2 py-0.5 text-[10px] font-bold">
                          <XCircle className="w-3 h-3" /> LOSS
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
