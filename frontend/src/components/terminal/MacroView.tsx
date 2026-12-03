"use client";

import React, { useMemo, useRef, useState } from "react";
import type { EChartsOption } from "echarts";
import { Camera, ChevronDown, ChevronRight } from "lucide-react";
import { EChartWrapper } from "@/components/charts/EChartWrapper";
import { exportEChartContainerAsPng } from "@/lib/exportChart";
import {
  computeIndexRankings,
  computeSectorMap,
  type MacroTimeframe,
} from "@/lib/quant/macro";
import { formatSignedPct } from "@/lib/utils";

interface MacroViewProps {
  onJumpToSymbol: (symbol: string) => void;
}

export function MacroView({ onJumpToSymbol }: MacroViewProps) {
  const [tab, setTab] = useState<"sectors" | "indices">("sectors");
  const [timeframe, setTimeframe] = useState<MacroTimeframe>("3M");
  const [expandedIndex, setExpandedIndex] = useState<string>("FOREXCOM:SPXUSD");
  const sectorChartBoxRef = useRef<HTMLDivElement | null>(null);

  const sectorData = useMemo(() => computeSectorMap(timeframe), [timeframe]);
  const indexRankings = useMemo(() => computeIndexRankings(), []);

  const sectorChartOption: EChartsOption = useMemo(() => {
    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#0B0E14",
        borderColor: "rgba(255,255,255,0.12)",
        textStyle: { color: "#E2E8F0", fontSize: 11 },
      },
      legend: {
        type: "scroll",
        bottom: 0,
        textStyle: { color: "#94A3B8", fontSize: 11 },
        pageTextStyle: { color: "#94A3B8" },
      },
      grid: { left: 48, right: 20, top: 20, bottom: 48 },
      xAxis: {
        type: "category",
        data: sectorData.dates,
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.1)" } },
        axisLabel: { color: "#94A3B8", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: "#94A3B8", fontSize: 11, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
      },
      series: sectorData.sectors.map((sec) => ({
        name: `${sec.ticker} (${sec.shortName})`,
        type: "line",
        showSymbol: false,
        smooth: 0.2,
        itemStyle: { color: sec.color },
        lineStyle: { color: sec.color, width: 1.9 },
        data: sec.normalizedSeries,
      })),
    };
  }, [sectorData]);

  const cyclePhases: Array<"Early Expansion" | "Mid-Cycle" | "Late-Cycle" | "Contraction"> = [
    "Early Expansion",
    "Mid-Cycle",
    "Late-Cycle",
    "Contraction",
  ];

  return (
    <div data-testid="macro-view" className="space-y-6">
      {/* Header & Clean 2-Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Macro Intelligence</h1>
          <p className="mt-1 text-sm text-slate-400">
            S&amp;P 500 11-sector relative rotation, economic cycle positioning, and global index
            fair value rankings.
          </p>
        </div>

        <div className="inline-flex items-center rounded-lg bg-[#12161F] border border-white/[0.08] p-0.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setTab("sectors")}
            data-testid="macro-tab-sectors"
            className={`px-4 py-1.5 rounded-md text-xs font-medium cursor-pointer transition ${
              tab === "sectors" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            Sector Map
          </button>
          <button
            type="button"
            onClick={() => setTab("indices")}
            data-testid="macro-tab-indices"
            className={`px-4 py-1.5 rounded-md text-xs font-medium cursor-pointer transition ${
              tab === "indices" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            Index Rankings
          </button>
        </div>
      </div>

      {/* ================= TAB 1: SECTOR MAP ================= */}
      {tab === "sectors" ? (
        <div className="space-y-6">
          {/* Economic Cycle Phase Banner */}
          <div
            data-testid="economic-cycle-card"
            className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="text-xs font-medium text-slate-400">Derived Economic Cycle Phase</span>
                <div className="mt-1 flex items-center gap-3">
                  <h2
                    data-testid="economic-cycle-phase"
                    className="text-xl font-semibold text-white"
                  >
                    {sectorData.cycle.phase}
                  </h2>
                  <span className="rounded-full bg-[#3B82F6]/15 text-[#3B82F6] px-2.5 py-0.5 font-mono-num text-xs font-medium">
                    {sectorData.cycle.confidencePct}% confidence
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-slate-400">{sectorData.cycle.summary}</p>
              </div>

              <div className="flex items-center gap-6 text-xs">
                <div>
                  <div className="text-slate-500">Cyclicals Avg ({timeframe})</div>
                  <div
                    className={`mt-0.5 font-mono-num text-sm font-semibold ${
                      sectorData.cycle.cyclicalAvgPct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                    }`}
                  >
                    {formatSignedPct(sectorData.cycle.cyclicalAvgPct)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Defensives Avg ({timeframe})</div>
                  <div
                    className={`mt-0.5 font-mono-num text-sm font-semibold ${
                      sectorData.cycle.defensiveAvgPct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                    }`}
                  >
                    {formatSignedPct(sectorData.cycle.defensiveAvgPct)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Leaders</div>
                  <div className="mt-0.5 font-mono-num text-sm font-semibold text-white">
                    {sectorData.cycle.leadingSectors.join(", ")}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
              {cyclePhases.map((p) => {
                const active = p === sectorData.cycle.phase;
                return (
                  <div
                    key={p}
                    className={`rounded-lg px-3 py-2 text-xs font-medium text-center border ${
                      active
                        ? "bg-[#3B82F6]/15 border-[#3B82F6]/50 text-white"
                        : "bg-[#0B0E14] border-white/[0.06] text-slate-500"
                    }`}
                  >
                    {p}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 11 S&P 500 Sectors Normalized Relative Performance Chart */}
          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  11 S&amp;P 500 Sectors Normalized Relative Performance
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Rebased to 0% at period start across XLK, XLF, XLV, XLE, XLI, XLY, XLP, XLU, XLB,
                  XLRE, XLC
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex items-center rounded-lg bg-[#0B0E14] border border-white/[0.08] p-0.5">
                  {(["1M", "3M", "6M", "1Y"] as const).map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => setTimeframe(tf)}
                      data-testid={`macro-tf-${tf}`}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                        timeframe === tf ? "bg-white/10 text-white" : "text-slate-400"
                      }`}
                    >
                      {tf}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    exportEChartContainerAsPng(
                      sectorChartBoxRef.current,
                      `Forecaster_SectorMap_${timeframe}.png`,
                      `S&P 500 Sector Map (${timeframe})`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  PNG
                </button>
              </div>
            </div>

            <div
              ref={sectorChartBoxRef}
              data-testid="sector-map-chart"
              className="h-[360px] w-full"
            >
              <EChartWrapper option={sectorChartOption} />
            </div>
          </div>

          {/* Compact Grid of Sector Market Mood Gauges */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-white">Sector Market Mood Gauges</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
              {sectorData.sectors.map((sec) => {
                const gaugePct = Math.max(0, Math.min(100, ((sec.mmmScore + 100) / 200) * 100));
                return (
                  <button
                    key={sec.symbol}
                    type="button"
                    onClick={() => onJumpToSymbol(sec.symbol)}
                    className="rounded-xl bg-[#12161F] border border-white/[0.08] hover:border-white/20 p-4 text-left transition cursor-pointer space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono-num text-xs font-semibold text-white">
                        {sec.ticker}
                      </span>
                      <span
                        className={`font-mono-num text-xs font-medium ${
                          sec.returnPct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                        }`}
                      >
                        {formatSignedPct(sec.returnPct, 1)}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 truncate">{sec.shortName}</div>
                    {/* Compact Mini Mood Meter Bar */}
                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-gradient-to-r from-[#10B981] via-slate-600 to-[#F43F5E] relative">
                        <span
                          className="w-2.5 h-2.5 rounded-full bg-white border border-[#0B0E14] absolute -top-0.5 -translate-x-1/2"
                          style={{ left: `${gaugePct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-400">
                        <span>MMM</span>
                        <span className="text-slate-200 font-semibold">
                          {sec.mmmScore > 0 ? "+" : ""}
                          {sec.mmmScore.toFixed(0)}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* ================= TAB 2: INDEX RANKINGS ================= */
        <div
          data-testid="index-rankings-table"
          className="rounded-xl bg-[#12161F] border border-white/[0.08] overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-white/[0.08]">
            <h2 className="text-sm font-semibold text-white">
              Global Index Fair Value &amp; Quality Rankings
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Weighted-average Composite Fair Value %, Rule of 40, and Market Mood — click any index
              to drill down into constituent sectors
            </p>
          </div>

          <div className="divide-y divide-white/[0.06]">
            {indexRankings.map((idxRow) => {
              const isExpanded = expandedIndex === idxRow.symbol;
              return (
                <div key={idxRow.symbol}>
                  <div
                    onClick={() =>
                      setExpandedIndex(isExpanded ? "" : idxRow.symbol)
                    }
                    data-testid={`index-row-${idxRow.name.replace(/\s+/g, "-").toLowerCase()}`}
                    className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-white/[0.02] cursor-pointer transition"
                  >
                    <div className="flex items-center gap-3 min-w-[200px]">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <div>
                        <div className="text-sm font-semibold text-white">{idxRow.name}</div>
                        <div className="text-xs text-slate-400">
                          {idxRow.region} · {idxRow.constituents} constituents
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-6 sm:gap-8 text-right font-mono-num text-sm">
                      <div>
                        <div className="text-[11px] text-slate-500">Weighted Fair Value</div>
                        <div
                          className={`font-semibold ${
                            idxRow.weightedFairValuePct >= 10
                              ? "text-[#10B981]"
                              : idxRow.weightedFairValuePct < 4
                              ? "text-[#F43F5E]"
                              : "text-white"
                          }`}
                        >
                          {formatSignedPct(idxRow.weightedFairValuePct, 1)}
                        </div>
                      </div>

                      <div>
                        <div className="text-[11px] text-slate-500">Avg Rule of 40</div>
                        <div className="font-semibold text-white">
                          {idxRow.avgRuleOf40.toFixed(1)}%
                        </div>
                      </div>

                      <div>
                        <div className="text-[11px] text-slate-500">Market Mood</div>
                        <div
                          className={`font-semibold ${
                            idxRow.mmmScore <= -50
                              ? "text-[#10B981]"
                              : idxRow.mmmScore >= 50
                              ? "text-[#F43F5E]"
                              : "text-slate-200"
                          }`}
                        >
                          {idxRow.mmmScore > 0 ? "+" : ""}
                          {idxRow.mmmScore.toFixed(0)}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-sans font-medium ${
                            idxRow.valuationVerdict === "Undervalued"
                              ? "bg-[#10B981]/15 text-[#10B981]"
                              : idxRow.valuationVerdict === "Stretched"
                              ? "bg-[#F43F5E]/15 text-[#F43F5E]"
                              : "bg-white/[0.06] text-slate-300"
                          }`}
                        >
                          {idxRow.valuationVerdict}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onJumpToSymbol(idxRow.symbol);
                          }}
                          className="rounded-md bg-white/[0.06] hover:bg-[#3B82F6] px-2.5 py-1 text-xs font-sans font-medium text-slate-200 hover:text-white cursor-pointer"
                        >
                          Chart
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Expanded Constituent Sector Drilldown */}
                  {isExpanded && (
                    <div className="px-6 pb-5 pt-2 bg-[#0B0E14]/60 border-t border-white/[0.06]">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-white/[0.08] text-slate-500">
                              <th className="py-2 pr-4">Constituent Sector</th>
                              <th className="py-2 px-4 text-right">Index Weight</th>
                              <th className="py-2 px-4 text-right">Sector Fair Value</th>
                              <th className="py-2 px-4 text-right">Rule of 40</th>
                              <th className="py-2 px-4 text-right">Sector MMM</th>
                              <th className="py-2 pl-4 text-right">Top Constituents</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.05]">
                            {idxRow.sectors.map((sec) => (
                              <tr key={sec.sector}>
                                <td className="py-2.5 pr-4 font-medium text-slate-200">
                                  {sec.sector}
                                </td>
                                <td className="py-2.5 px-4 text-right font-mono-num text-slate-300">
                                  {sec.weightPct.toFixed(1)}%
                                </td>
                                <td
                                  className={`py-2.5 px-4 text-right font-mono-num font-semibold ${
                                    sec.fairValueUpsidePct >= 0
                                      ? "text-[#10B981]"
                                      : "text-[#F43F5E]"
                                  }`}
                                >
                                  {formatSignedPct(sec.fairValueUpsidePct, 1)}
                                </td>
                                <td className="py-2.5 px-4 text-right font-mono-num text-white">
                                  {sec.ruleOf40.toFixed(1)}%
                                </td>
                                <td className="py-2.5 px-4 text-right font-mono-num text-slate-300">
                                  {sec.mmmScore > 0 ? "+" : ""}
                                  {sec.mmmScore.toFixed(0)}
                                </td>
                                <td className="py-2.5 pl-4 text-right font-mono-num text-slate-400">
                                  {sec.topHoldings.join(", ")}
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
            })}
          </div>
        </div>
      )}
    </div>
  );
}
