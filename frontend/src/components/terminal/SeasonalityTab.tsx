"use client";

import React, { useCallback, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Upload } from "lucide-react";
import { SeasonalityChart } from "@/components/charts/SeasonalityChart";
import type { MarketInstrument } from "@/lib/markets";
import {
  computeLocalSeasonality,
  parseCsvOhlcv,
  type DailyClosePoint,
} from "@/lib/quant/seasonality";
import { formatSignedPct } from "@/lib/utils";

const SEASONAL_PRESETS = [
  { label: "Nov 15 – Dec 31", start: 319, end: 365 },
  { label: "Jan 01 – Mar 31", start: 1, end: 90 },
  { label: "Apr 01 – Jun 30", start: 91, end: 181 },
  { label: "Jul 01 – Sep 15", start: 182, end: 258 },
  { label: "Oct 01 – Dec 31", start: 274, end: 365 },
];

export function SeasonalityTab({ instrument }: { instrument: MarketInstrument }) {
  const [startDoy, setStartDoy] = useState(319);
  const [endDoy, setEndDoy] = useState(365);
  const [horizon, setHorizon] = useState<10 | 20 | 30>(20);
  const [visibleHorizons, setVisibleHorizons] = useState({
    y10: true,
    y20: true,
    y30: true,
    currentYear: true,
  });
  const [customSeries, setCustomSeries] = useState<DailyClosePoint[] | null>(null);
  const [showTable, setShowTable] = useState(true);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const seasonality = useMemo(
    () => computeLocalSeasonality(instrument.symbol, startDoy, endDoy, horizon, customSeries),
    [instrument.symbol, startDoy, endDoy, horizon, customSeries]
  );

  const handleRangeSelect = useCallback((s: number, e: number) => {
    setStartDoy(s);
    setEndDoy(e);
  }, []);

  const handleCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const parsed = parseCsvOhlcv(await file.text());
    if (parsed.length > 60) setCustomSeries(parsed);
    e.target.value = "";
  };

  const win = seasonality.selected_window;

  return (
    <div className="space-y-6">
      {/* 4 Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
          <span className="text-xs font-medium text-slate-400">Historical Win Rate</span>
          <div
            data-testid="seasonal-win-rate"
            className={`mt-2 text-2xl font-semibold tabular-nums ${
              win.win_rate_pct >= 65 ? "text-[#10B981]" : "text-white"
            }`}
          >
            {win.win_rate_pct.toFixed(1)}%
          </div>
          <p className="mt-1 text-sm text-slate-400">
            {win.start_label} – {win.end_label} ({win.sample_years} yrs)
          </p>
        </div>

        <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
          <span className="text-xs font-medium text-slate-400">Average Return</span>
          <div
            className={`mt-2 text-2xl font-semibold tabular-nums ${
              win.avg_return_pct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
            }`}
          >
            {formatSignedPct(win.avg_return_pct)}
          </div>
          <p className="mt-1 text-sm text-slate-400">Lookback {horizon}Y window</p>
        </div>

        <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
          <span className="text-xs font-medium text-slate-400">Median Return</span>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-white">
            {formatSignedPct(win.median_return_pct)}
          </div>
          <p className="mt-1 text-sm text-slate-400">Outlier-resistant midpoint</p>
        </div>

        <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
          <span className="text-xs font-medium text-slate-400">Max Drawdown</span>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-[#F43F5E]">
            {win.avg_max_drawdown_pct.toFixed(2)}%
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Worst {win.worst_max_drawdown_pct.toFixed(2)}%
          </p>
        </div>
      </div>

      {/* Main Detrended Seasonality Chart + 2026 Overlay */}
      <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Detrended 10Y / 20Y / 30Y Cycles vs 2026 · {instrument.symbol}
            </h2>
            <p
              data-testid="selected-seasonal-window"
              className="text-xs text-slate-400 mt-0.5"
            >
              Drag horizontally on the chart to scan any date window · Active: {win.start_label} →{" "}
              {win.end_label}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 text-xs text-slate-300">
              {(
                [
                  { key: "y10", label: "10Y" },
                  { key: "y20", label: "20Y" },
                  { key: "y30", label: "30Y" },
                  { key: "currentYear", label: "2026" },
                ] as const
              ).map((k) => (
                <label key={k.key} className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={visibleHorizons[k.key]}
                    onChange={() =>
                      setVisibleHorizons((p) => ({ ...p, [k.key]: !p[k.key] }))
                    }
                    className="accent-[#3B82F6]"
                  />
                  {k.label}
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
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              CSV
            </button>
            <input ref={fileRef} type="file" accept=".csv" onChange={handleCsv} className="hidden" />
          </div>
        </div>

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

        <SeasonalityChart
          curves={seasonality.curves}
          startDoy={startDoy}
          endDoy={endDoy}
          visibleHorizons={visibleHorizons}
          onRangeSelect={handleRangeSelect}
        />
      </div>

      {/* Collapsible Year-by-Year Breakdown Table */}
      <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
        <button
          type="button"
          onClick={() => setShowTable((v) => !v)}
          className="w-full flex items-center justify-between text-left cursor-pointer"
        >
          <div>
            <h3 className="text-sm font-semibold text-white">
              Year-by-Year Breakdown ({win.start_label} – {win.end_label})
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {win.sample_years} trailing observations from local 30Y dataset
            </p>
          </div>
          {showTable ? (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronRight className="w-4 h-4 text-slate-400" />
          )}
        </button>

        {showTable && (
          <div className="mt-4 pt-4 border-t border-white/[0.08] overflow-x-auto max-h-[380px] overflow-y-auto terminal-scroll">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                  <th className="py-2 pr-4">Year</th>
                  <th className="py-2 px-4">Date Window</th>
                  <th className="py-2 px-4 text-right">Return</th>
                  <th className="py-2 pl-4 text-right">Max Drawdown</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {win.yearly_breakdown.map((row) => (
                  <tr key={row.year} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 pr-4 font-mono-num font-medium text-white">{row.year}</td>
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
        )}
      </div>
    </div>
  );
}
