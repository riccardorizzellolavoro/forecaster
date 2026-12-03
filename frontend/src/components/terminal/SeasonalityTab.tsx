"use client";

import React, { useCallback, useMemo, useRef, useState } from "react";
import type { EChartsOption } from "echarts";
import { Camera, ChevronDown, ChevronRight, Star, Upload } from "lucide-react";
import { EChartWrapper } from "@/components/charts/EChartWrapper";
import { SeasonalityChart } from "@/components/charts/SeasonalityChart";
import { PresetToolbar } from "@/components/terminal/PresetToolbar";
import { exportEChartContainerAsPng } from "@/lib/exportChart";
import type { MarketInstrument } from "@/lib/markets";
import { computeLocalPattern } from "@/lib/quant/pattern";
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

function heatCellClass(val: number | null): string {
  if (val === null) return "bg-white/[0.02] text-slate-600";
  if (val >= 6) return "bg-[#10B981]/35 text-emerald-100 font-semibold";
  if (val >= 2) return "bg-[#10B981]/20 text-[#10B981]";
  if (val > 0) return "bg-[#10B981]/10 text-emerald-300";
  if (val <= -6) return "bg-[#F43F5E]/35 text-rose-100 font-semibold";
  if (val <= -2) return "bg-[#F43F5E]/20 text-[#F43F5E]";
  return "bg-[#F43F5E]/10 text-rose-300";
}

export function SeasonalityTab({ instrument }: { instrument: MarketInstrument }) {
  const [mode, setMode] = useState<"seasonality" | "matrix" | "pattern">("seasonality");

  // Seasonality state
  const [startDoy, setStartDoy] = useState(319);
  const [endDoy, setEndDoy] = useState(365);
  const [horizon, setHorizon] = useState<10 | 20 | 30>(20);
  const [visibleHorizons, setVisibleHorizons] = useState({
    y10: true,
    y20: true,
    y30: true,
    dailyAvg: true,
    currentYear: true,
  });
  const [customSeries, setCustomSeries] = useState<DailyClosePoint[] | null>(null);
  const [showTable, setShowTable] = useState(true);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Pattern & Time Machine state
  const [patternWindow, setPatternWindow] = useState<20 | 30 | 60>(30);
  const seasChartBoxRef = useRef<HTMLDivElement | null>(null);
  const matrixChartBoxRef = useRef<HTMLDivElement | null>(null);
  const patternChartBoxRef = useRef<HTMLDivElement | null>(null);

  const seasonality = useMemo(
    () => computeLocalSeasonality(instrument.symbol, startDoy, endDoy, horizon, customSeries),
    [instrument.symbol, startDoy, endDoy, horizon, customSeries]
  );

  const pattern = useMemo(
    () => computeLocalPattern(instrument.symbol, patternWindow, 30, customSeries),
    [instrument.symbol, patternWindow, customSeries]
  );

  // Monthly Matrix Avg Return Bar Chart
  const monthlyBarOption: EChartsOption = useMemo(() => {
    const ms = seasonality.monthly_matrix.months;
    return {
      animation: false,
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#0B0E14",
        borderColor: "rgba(255,255,255,0.12)",
        textStyle: { color: "#E2E8F0", fontSize: 12 },
      },
      grid: { left: 46, right: 16, top: 20, bottom: 26 },
      xAxis: {
        type: "category",
        data: ms.map((m) => m.label),
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.1)" } },
        axisLabel: { color: "#94A3B8", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: "#94A3B8", fontSize: 11, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
      },
      series: [
        {
          name: "Avg Monthly Return (%)",
          type: "bar",
          barMaxWidth: 32,
          data: ms.map((m) => ({
            value: m.avgReturnPct,
            itemStyle: {
              color: m.avgReturnPct >= 0 ? "#10B981" : "#F43F5E",
              borderRadius: m.avgReturnPct >= 0 ? [3, 3, 0, 0] : [0, 0, 3, 3],
            },
          })),
        },
      ],
    };
  }, [seasonality.monthly_matrix.months]);

  const patternOption: EChartsOption = useMemo(() => {
    return {
      animation: false,
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#0B0E14",
        borderColor: "rgba(255,255,255,0.12)",
        textStyle: { color: "#E2E8F0", fontSize: 12 },
      },
      legend: {
        top: 0,
        right: 0,
        textStyle: { color: "#94A3B8", fontSize: 11 },
      },
      grid: { left: 48, right: 20, top: 38, bottom: 28 },
      xAxis: {
        type: "category",
        data: pattern.labels,
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.1)" } },
        axisLabel: { color: "#94A3B8", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: "#94A3B8", fontSize: 11, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
      },
      series: [
        {
          name: "Current Trajectory",
          type: "line",
          showSymbol: false,
          itemStyle: { color: "#F8FAFC" },
          lineStyle: { color: "#F8FAFC", width: 2.4 },
          data: pattern.currentPath,
          markLine: {
            symbol: "none",
            silent: true,
            lineStyle: { color: "rgba(255,255,255,0.25)", type: "dashed" },
            label: { formatter: "Today", color: "#94A3B8", fontSize: 10 },
            data: [{ xAxis: "Now" }],
          },
        },
        {
          name: "Avg Bullish Path",
          type: "line",
          showSymbol: false,
          itemStyle: { color: "#10B981" },
          lineStyle: { color: "#10B981", width: 2.2 },
          data: pattern.avgBullishPath,
        },
        {
          name: "Avg Bearish Path",
          type: "line",
          showSymbol: false,
          itemStyle: { color: "#F43F5E" },
          lineStyle: { color: "#F43F5E", width: 2.2 },
          data: pattern.avgBearishPath,
        },
        {
          name: `Time Machine (${pattern.closestMatch.dateRangeLabel})`,
          type: "line",
          showSymbol: false,
          itemStyle: { color: "#3B82F6" },
          lineStyle: { color: "#3B82F6", width: 2, type: "dashed" },
          data: pattern.closestMatchPath,
        },
      ],
    };
  }, [pattern]);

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
  const matrix = seasonality.monthly_matrix;

  return (
    <div className="space-y-6">
      {/* Mode Toggle + CSV Import */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex flex-wrap items-center rounded-lg bg-[#12161F] border border-white/[0.08] p-0.5">
          <button
            type="button"
            onClick={() => setMode("seasonality")}
            data-testid="seas-mode-seasonality"
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition ${
              mode === "seasonality" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            30Y Detrended Seasonality
          </button>
          <button
            type="button"
            onClick={() => setMode("matrix")}
            data-testid="seas-mode-matrix"
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition ${
              mode === "matrix" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            Monthly Matrix
          </button>
          <button
            type="button"
            onClick={() => setMode("pattern")}
            data-testid="seas-mode-pattern"
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition ${
              mode === "pattern" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            Pattern &amp; Time Machine
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#12161F] hover:bg-white/[0.08] border border-white/[0.08] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Import OHLC CSV
          </button>
          <input ref={fileRef} type="file" accept=".csv" onChange={handleCsv} className="hidden" />
        </div>
      </div>

      {/* Saved Seasonality Presets Toolbar */}
      <PresetToolbar
        tool="seasonality"
        currentConfig={{
          startDoy,
          endDoy,
          horizon,
          showDailyAvg: visibleHorizons.dailyAvg,
        }}
        onApplyConfig={(cfg) => {
          if (typeof cfg.startDoy === "number") setStartDoy(cfg.startDoy);
          if (typeof cfg.endDoy === "number") setEndDoy(cfg.endDoy);
          if (cfg.horizon === 10 || cfg.horizon === 20 || cfg.horizon === 30) {
            setHorizon(cfg.horizon);
          }
          if (typeof cfg.showDailyAvg === "boolean") {
            setVisibleHorizons((p) => ({ ...p, dailyAvg: cfg.showDailyAvg as boolean }));
          }
        }}
      />

      {/* ================= MODE 1: SEASONALITY ================= */}
      {mode === "seasonality" && (
        <>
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

          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Detrended 10Y / 20Y / 30Y Cycles &amp; Daily Average · {instrument.symbol}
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
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                  {(
                    [
                      { key: "y10", label: "10Y" },
                      { key: "y20", label: "20Y" },
                      { key: "y30", label: "30Y" },
                      { key: "dailyAvg", label: "Daily Avg" },
                      { key: "currentYear", label: "2026" },
                    ] as const
                  ).map((k) => (
                    <label key={k.key} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={visibleHorizons[k.key]}
                        data-testid={`seas-toggle-${k.key}`}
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
                  onClick={() =>
                    exportEChartContainerAsPng(
                      seasChartBoxRef.current,
                      `Forecaster_${instrument.ticker}_Seasonality_${horizon}Y.png`,
                      `${instrument.symbol} · Seasonality (${horizon}Y)`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  PNG
                </button>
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

            <div ref={seasChartBoxRef}>
              <SeasonalityChart
                curves={seasonality.curves}
                startDoy={startDoy}
                endDoy={endDoy}
                visibleHorizons={visibleHorizons}
                onRangeSelect={handleRangeSelect}
              />
            </div>
          </div>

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
            )}
          </div>
        </>
      )}

      {/* ================= MODE 2: MONTHLY PERFORMANCE MATRIX ================= */}
      {mode === "matrix" && (
        <div data-testid="seasonality-monthly-matrix" className="space-y-6">
          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Monthly Performance Summary ({horizon}Y Lookback) · {instrument.symbol}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Win probability %, average return %, and median return % for all 12 calendar months
                </p>
              </div>
              <div className="flex items-center gap-2">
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
                  onClick={() =>
                    exportEChartContainerAsPng(
                      matrixChartBoxRef.current,
                      `Forecaster_${instrument.ticker}_MonthlySeasonality_${horizon}Y.png`,
                      `${instrument.symbol} · Monthly Seasonality (${horizon}Y)`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Export PNG
                </button>
              </div>
            </div>

            <div ref={matrixChartBoxRef} className="h-[220px] w-full">
              <EChartWrapper option={monthlyBarOption} />
            </div>

            {/* 12-Month Summary Row */}
            <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-12 gap-2 pt-2">
              {matrix.months.map((m) => (
                <div
                  key={m.label}
                  className="rounded-lg bg-[#0B0E14] border border-white/[0.06] p-2.5 text-center"
                >
                  <div className="text-[11px] font-semibold text-slate-300">{m.label}</div>
                  <div
                    className={`mt-1 font-mono-num text-xs font-semibold ${
                      m.avgReturnPct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                    }`}
                  >
                    {formatSignedPct(m.avgReturnPct, 1)}
                  </div>
                  <div className="mt-0.5 font-mono-num text-[10px] text-slate-400">
                    Win {m.winRatePct.toFixed(0)}%
                  </div>
                  <div className="font-mono-num text-[10px] text-slate-500">
                    Med {formatSignedPct(m.medianReturnPct, 1)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Color-Coded Year × Month Heatmap Grid */}
          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Year × Month Return Heatmap ({matrix.rows.length} Years)
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Color-coded monthly returns with full-year performance column
              </p>
            </div>

            <div className="overflow-x-auto max-h-[460px] overflow-y-auto terminal-scroll">
              <table className="w-full text-center text-xs font-mono-num border-separate border-spacing-1">
                <thead>
                  <tr className="text-slate-400">
                    <th className="py-1.5 px-2 text-left font-sans">Year</th>
                    {matrix.months.map((m) => (
                      <th key={m.label} className="py-1.5 px-1.5 font-sans">
                        {m.label}
                      </th>
                    ))}
                    <th className="py-1.5 px-2 text-right font-sans">Annual</th>
                  </tr>
                </thead>
                <tbody>
                  {matrix.rows.map((row) => (
                    <tr key={row.year}>
                      <td className="py-1.5 px-2 text-left font-semibold text-slate-200">
                        {row.year}
                      </td>
                      {row.months.map((val, idx) => (
                        <td
                          key={idx}
                          className={`py-1.5 px-1.5 rounded ${heatCellClass(val)}`}
                        >
                          {val !== null ? `${val > 0 ? "+" : ""}${val.toFixed(1)}%` : "—"}
                        </td>
                      ))}
                      <td
                        className={`py-1.5 px-2 text-right font-semibold ${
                          row.annualReturnPct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                        }`}
                      >
                        {formatSignedPct(row.annualReturnPct, 1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODE 3: PATTERN & TIME MACHINE ================= */}
      {mode === "pattern" && (
        <div data-testid="pattern-time-machine-panel" className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
              <span className="text-xs font-medium text-slate-400">Bullish vs Bearish Odds</span>
              <div className="mt-2 flex items-baseline gap-2">
                <span
                  data-testid="pattern-bullish-prob"
                  className="text-2xl font-semibold tabular-nums text-[#10B981]"
                >
                  {pattern.bullishProbabilityPct.toFixed(0)}%
                </span>
                <span className="text-xs text-slate-500">/</span>
                <span className="text-lg font-semibold tabular-nums text-[#F43F5E]">
                  {pattern.bearishProbabilityPct.toFixed(0)}%
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-400">
                {pattern.sampleCount} historical matches (r̄ = {pattern.avgCorrelation.toFixed(2)})
              </p>
            </div>

            <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
              <span className="text-xs font-medium text-slate-400">Avg 30D Forward Return</span>
              <div
                className={`mt-2 text-2xl font-semibold tabular-nums ${
                  pattern.avgForwardReturnPct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                }`}
              >
                {formatSignedPct(pattern.avgForwardReturnPct)}
              </div>
              <p className="mt-1 text-sm text-slate-400">
                Bull {formatSignedPct(pattern.bullishAvgReturnPct)} · Bear{" "}
                {formatSignedPct(pattern.bearishAvgReturnPct)}
              </p>
            </div>

            <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
              <span className="text-xs font-medium text-slate-400">Robustness Rating</span>
              <div
                data-testid="pattern-stars"
                className="mt-2 flex items-center gap-1 text-amber-400"
              >
                {[1, 2, 3, 4, 5].map((i) => (
                  <Star
                    key={i}
                    className={`w-5 h-5 ${
                      i <= Math.round(pattern.robustnessStars)
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-700"
                    }`}
                  />
                ))}
                <span className="ml-1.5 font-mono-num text-sm font-semibold text-white">
                  {pattern.robustnessStars.toFixed(1)}/5
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-400">Sample depth &amp; correlation strength</p>
            </div>

            <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
              <span className="text-xs font-medium text-slate-400">Closest Time Machine Match</span>
              <div
                data-testid="pattern-closest-match"
                className="mt-2 text-lg font-semibold text-[#3B82F6] truncate"
              >
                {pattern.closestMatch.dateRangeLabel}
              </div>
              <p className="mt-1 text-sm text-slate-400">
                r = {pattern.closestMatch.correlation.toFixed(2)} · Fwd{" "}
                {formatSignedPct(pattern.closestMatch.forwardReturnPct)}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Rolling Pearson Pattern &amp; Time Machine · {instrument.symbol}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Comparing last {patternWindow} trading days against 30 years of local OHLC history
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex items-center rounded-lg bg-[#0B0E14] border border-white/[0.08] p-0.5">
                  {([20, 30, 60] as const).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setPatternWindow(w)}
                      data-testid={`pattern-window-${w}`}
                      className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                        patternWindow === w ? "bg-white/10 text-white" : "text-slate-400"
                      }`}
                    >
                      {w}D
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    exportEChartContainerAsPng(
                      patternChartBoxRef.current,
                      `Forecaster_${instrument.ticker}_Pattern_${patternWindow}D.png`,
                      `${instrument.symbol} · Pattern & Time Machine (${patternWindow}D)`
                    )
                  }
                  data-testid="pattern-export-png-btn"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Export PNG
                </button>
              </div>
            </div>

            <div ref={patternChartBoxRef} data-testid="pattern-chart" className="h-[360px] w-full">
              <EChartWrapper option={patternOption} />
            </div>

            <div className="pt-4 border-t border-white/[0.08] overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                    <th className="py-2 pr-4">Historical Analogue Window</th>
                    <th className="py-2 px-4 text-right">Pearson r</th>
                    <th className="py-2 pl-4 text-right">30D Forward Outcome</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {pattern.topMatches.map((m) => (
                    <tr key={m.startDate} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 pr-4 font-medium text-slate-200">{m.dateRangeLabel}</td>
                      <td className="py-2.5 px-4 text-right font-mono-num text-[#3B82F6]">
                        {m.correlation.toFixed(3)}
                      </td>
                      <td
                        className={`py-2.5 pl-4 text-right font-mono-num font-semibold ${
                          m.forwardReturnPct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                        }`}
                      >
                        {formatSignedPct(m.forwardReturnPct)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
