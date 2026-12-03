"use client";

import React, { useMemo, useRef, useState } from "react";
import type { EChartsOption, SeriesOption } from "echarts";
import { Camera, ChevronDown, ChevronRight } from "lucide-react";
import { EChartWrapper } from "@/components/charts/EChartWrapper";
import { PresetToolbar } from "@/components/terminal/PresetToolbar";
import { exportEChartContainerAsPng } from "@/lib/exportChart";
import type { MarketInstrument } from "@/lib/markets";
import { computeMoodAndDrawdown } from "@/lib/quant/moodDrawdown";

export function MoodDrawdownTab({ instrument }: { instrument: MarketInstrument }) {
  const [showSubIndicators, setShowSubIndicators] = useState(false);
  const mmmBoxRef = useRef<HTMLDivElement | null>(null);
  const ddBoxRef = useRef<HTMLDivElement | null>(null);

  const data = useMemo(() => computeMoodAndDrawdown(instrument.symbol), [instrument.symbol]);

  const gaugeOption: EChartsOption = useMemo(() => {
    const score = data.currentMmm;
    const valueColor =
      score <= -50 ? "#10B981" : score >= 50 ? "#F43F5E" : "#E2E8F0";

    return {
      backgroundColor: "transparent",
      series: [
        {
          type: "gauge",
          startAngle: 200,
          endAngle: -20,
          min: -100,
          max: 100,
          splitNumber: 4,
          radius: "95%",
          center: ["50%", "62%"],
          axisLine: {
            lineStyle: {
              width: 14,
              color: [
                [0.25, "#10B981"], // -100 to -50 Panic/Oversold
                [0.75, "#334155"], // -50 to +50 Neutral
                [1, "#F43F5E"], // +50 to +100 Overbought/FOMO
              ],
            },
          },
          pointer: {
            length: "62%",
            width: 4,
            itemStyle: { color: "#F8FAFC" },
          },
          axisTick: { show: false },
          splitLine: { length: 10, lineStyle: { color: "#0B0E14", width: 2 } },
          axisLabel: {
            distance: 18,
            color: "#64748B",
            fontSize: 10,
            formatter: (v: number) => (v === -100 ? "-100" : v === 0 ? "0" : v === 100 ? "+100" : ""),
          },
          detail: {
            valueAnimation: true,
            offsetCenter: [0, "26%"],
            fontSize: 26,
            fontWeight: 700,
            color: valueColor,
            formatter: (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(0)}`,
          },
          data: [{ value: score }],
        },
      ],
    };
  }, [data.currentMmm]);

  const oscillatorOption: EChartsOption = useMemo(() => {
    const dates = data.history.map((p) => p.date);
    const markerPoints = data.history
      .map((p, idx) =>
        p.signal
          ? {
              name: p.signal,
              coord: [idx, p.mmm],
              value: p.signal.includes("Div") ? "DIV" : "0X",
              itemStyle: {
                color: p.signal.startsWith("Bullish") ? "#10B981" : "#F43F5E",
              },
            }
          : null
      )
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const series: SeriesOption[] = [
      {
        name: "Market Mood Meter (MMM)",
        type: "line",
        showSymbol: false,
        smooth: 0.25,
        itemStyle: { color: "#3B82F6" },
        lineStyle: { color: "#3B82F6", width: 2.3 },
        areaStyle: {
          color: "rgba(59, 130, 246, 0.12)",
        },
        data: data.history.map((p) => p.mmm),
        markArea: {
          silent: true,
          data: [
            [
              { yAxis: 50, itemStyle: { color: "rgba(244, 63, 94, 0.08)" } },
              { yAxis: 100 },
            ],
            [
              { yAxis: -100, itemStyle: { color: "rgba(16, 185, 129, 0.08)" } },
              { yAxis: -50 },
            ],
          ],
        },
        markLine: {
          symbol: "none",
          silent: true,
          lineStyle: { type: "dashed", width: 1 },
          data: [
            { yAxis: 50, lineStyle: { color: "rgba(244,63,94,0.45)" }, label: { show: false } },
            { yAxis: 0, lineStyle: { color: "rgba(255,255,255,0.22)" }, label: { show: false } },
            { yAxis: -50, lineStyle: { color: "rgba(16,185,129,0.45)" }, label: { show: false } },
          ],
        },
        markPoint: {
          symbolSize: 32,
          label: { fontSize: 9, color: "#0B0E14", fontWeight: 700 },
          data: markerPoints.slice(-6),
        },
      },
    ];

    if (showSubIndicators) {
      series.push(
        {
          name: "Advanced DPO",
          type: "line",
          showSymbol: false,
          lineStyle: { color: "#10B981", width: 1.2, type: "dotted" },
          data: data.history.map((p) => p.dpo),
        },
        {
          name: "Wyckoff Cause/Effect",
          type: "line",
          showSymbol: false,
          lineStyle: { color: "#F59E0B", width: 1.2, type: "dotted" },
          data: data.history.map((p) => p.wyckoff),
        },
        {
          name: "Speed Indicator",
          type: "line",
          showSymbol: false,
          lineStyle: { color: "#A855F7", width: 1.2, type: "dotted" },
          data: data.history.map((p) => p.speed),
        }
      );
    }

    return {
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
      grid: { left: 42, right: 16, top: 34, bottom: 26 },
      xAxis: {
        type: "category",
        data: dates,
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.1)" } },
        axisLabel: { color: "#94A3B8", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        min: -100,
        max: 100,
        interval: 50,
        axisLabel: { color: "#94A3B8", fontSize: 11 },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
      },
      series,
    };
  }, [data.history, showSubIndicators]);

  const drawdownOption: EChartsOption = useMemo(() => {
    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#0B0E14",
        borderColor: "rgba(255,255,255,0.12)",
        textStyle: { color: "#E2E8F0", fontSize: 12 },
        valueFormatter: (v) => `${Number(v).toFixed(2)}%`,
      },
      grid: { left: 48, right: 16, top: 18, bottom: 28 },
      xAxis: {
        type: "category",
        data: data.drawdown.curve.map((p) => p.date),
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.1)" } },
        axisLabel: { color: "#94A3B8", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        max: 0,
        axisLabel: { color: "#94A3B8", fontSize: 11, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
      },
      series: [
        {
          name: "Drawdown from ATH",
          type: "line",
          showSymbol: false,
          lineStyle: { color: "#F43F5E", width: 1.8 },
          areaStyle: { color: "rgba(244, 63, 94, 0.18)" },
          data: data.drawdown.curve.map((p) => p.drawdownPct),
        },
      ],
    };
  }, [data.drawdown.curve]);

  return (
    <div data-testid="mood-drawdown-panel" className="space-y-6">
      {/* Saved Mood & Drawdown Presets */}
      <PresetToolbar
        tool="mood"
        currentConfig={{ showSubIndicators }}
        onApplyConfig={(cfg) => {
          if (typeof cfg.showSubIndicators === "boolean") {
            setShowSubIndicators(cfg.showSubIndicators);
          }
        }}
      />

      {/* Row 1: Market Mood Meter Speedometer + Historical Oscillator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-xl bg-[#12161F] border border-white/[0.08] p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Market Mood Meter</h2>
              <p className="text-xs text-slate-400 mt-0.5">-100 Panic → +100 FOMO</p>
            </div>
            <span
              data-testid="mmm-zone-badge"
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                data.tone === "emerald"
                  ? "bg-[#10B981]/15 text-[#10B981]"
                  : data.tone === "rose"
                  ? "bg-[#F43F5E]/15 text-[#F43F5E]"
                  : "bg-white/[0.06] text-slate-300"
              }`}
            >
              {data.zone}
            </span>
          </div>

          <div data-testid="mmm-speedometer" className="h-[220px] w-full">
            <EChartWrapper option={gaugeOption} />
          </div>

          <div className="space-y-2 pt-3 border-t border-white/[0.08] text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Active Divergence</span>
              <span
                className={`font-medium ${
                  data.activeDivergence?.startsWith("Bullish")
                    ? "text-[#10B981]"
                    : data.activeDivergence?.startsWith("Bearish")
                    ? "text-[#F43F5E]"
                    : "text-slate-400"
                }`}
              >
                {data.activeDivergence ?? "None detected"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Latest Zero-Line Cross</span>
              <span className="font-medium text-slate-200">
                {data.recentZeroCross ?? "None recent"}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Historical MMM Oscillator · {instrument.symbol}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Highlights extreme zones (&lt;-50 / &gt;+50), divergences (DIV), and zero-line crosses (0X)
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSubIndicators((v) => !v)}
                data-testid="mmm-toggle-subindicators"
                className="inline-flex items-center gap-1 rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
              >
                {showSubIndicators ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
                3 Sub-Indicators
              </button>

              <button
                type="button"
                onClick={() =>
                  exportEChartContainerAsPng(
                    mmmBoxRef.current,
                    `Forecaster_${instrument.ticker}_MMM.png`,
                    `${instrument.symbol} · Market Mood Meter (${data.currentMmm})`
                  )
                }
                data-testid="mmm-export-png-btn"
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                Export PNG
              </button>
            </div>
          </div>

          <div ref={mmmBoxRef} data-testid="mmm-oscillator-chart" className="h-[250px] w-full">
            <EChartWrapper option={oscillatorOption} />
          </div>

          {/* Collapsible 3 Underlying Sub-Indicators Readout */}
          {showSubIndicators && (
            <div
              data-testid="mmm-subindicators-grid"
              className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-white/[0.08]"
            >
              <div className="rounded-lg bg-[#0B0E14] border border-white/[0.06] p-3.5">
                <div className="text-xs text-slate-400">1. Advanced DPO</div>
                <div className="mt-1 font-mono-num text-lg font-semibold text-[#10B981]">
                  {data.currentDpo > 0 ? "+" : ""}
                  {data.currentDpo.toFixed(1)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Std-normalized detrended price cycle
                </div>
              </div>
              <div className="rounded-lg bg-[#0B0E14] border border-white/[0.06] p-3.5">
                <div className="text-xs text-slate-400">2. Wyckoff Cause/Effect</div>
                <div className="mt-1 font-mono-num text-lg font-semibold text-amber-400">
                  {data.currentWyckoff > 0 ? "+" : ""}
                  {data.currentWyckoff.toFixed(1)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Volume-weighted effort vs. result
                </div>
              </div>
              <div className="rounded-lg bg-[#0B0E14] border border-white/[0.06] p-3.5">
                <div className="text-xs text-slate-400">3. Speed Indicator</div>
                <div className="mt-1 font-mono-num text-lg font-semibold text-purple-400">
                  {data.currentSpeed > 0 ? "+" : ""}
                  {data.currentSpeed.toFixed(1)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Smoothed ROC acceleration
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Drawdown Analyzer */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
          <span className="text-xs font-medium text-slate-400">Current Drawdown from ATH</span>
          <div
            data-testid="drawdown-current"
            className={`mt-2 text-2xl font-semibold tabular-nums ${
              data.drawdown.currentDrawdownPct <= -10 ? "text-[#F43F5E]" : "text-white"
            }`}
          >
            {data.drawdown.currentDrawdownPct.toFixed(2)}%
          </div>
          <p className="mt-1 text-sm text-slate-400">Peak date {data.drawdown.athDate}</p>
        </div>

        <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
          <span className="text-xs font-medium text-slate-400">Historical Max Drawdown</span>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-[#F43F5E]">
            {data.drawdown.maxDrawdownPct.toFixed(2)}%
          </div>
          <p className="mt-1 text-sm text-slate-400">Deepest peak-to-trough decline</p>
        </div>

        <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
          <span className="text-xs font-medium text-slate-400">Average Recovery Time</span>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-white">
            {data.drawdown.avgRecoveryDays} days
          </div>
          <p className="mt-1 text-sm text-slate-400">Mean calendar days back to new ATH</p>
        </div>
      </div>

      <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Underwater Drawdown Curve · {instrument.symbol}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              5-year rolling distance below running all-time high &amp; top 5 historical drawdowns
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              exportEChartContainerAsPng(
                ddBoxRef.current,
                `Forecaster_${instrument.ticker}_Drawdown.png`,
                `${instrument.symbol} · Historical Drawdown Curve`
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            Export PNG
          </button>
        </div>

        <div ref={ddBoxRef} data-testid="drawdown-chart" className="h-[240px] w-full">
          <EChartWrapper option={drawdownOption} />
        </div>

        <div className="pt-4 border-t border-white/[0.08] overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                <th className="py-2 pr-4">#</th>
                <th className="py-2 px-4">Peak Date</th>
                <th className="py-2 px-4">Trough Date</th>
                <th className="py-2 px-4">Recovery Date</th>
                <th className="py-2 px-4 text-right">Max Depth</th>
                <th className="py-2 pl-4 text-right">Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {data.drawdown.topEpisodes.map((ep) => (
                <tr key={`${ep.rank}-${ep.peakDate}`} className="hover:bg-white/[0.02]">
                  <td className="py-2.5 pr-4 font-mono-num text-slate-500">{ep.rank}</td>
                  <td className="py-2.5 px-4 font-mono-num text-slate-300">{ep.peakDate}</td>
                  <td className="py-2.5 px-4 font-mono-num text-slate-300">{ep.troughDate}</td>
                  <td className="py-2.5 px-4 font-mono-num text-slate-400">
                    {ep.recoveryDate ?? "Ongoing"}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono-num font-semibold text-[#F43F5E]">
                    {ep.depthPct.toFixed(2)}%
                  </td>
                  <td className="py-2.5 pl-4 text-right font-mono-num text-slate-300">
                    {ep.durationDays}d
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
