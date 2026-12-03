"use client";

import React, { useMemo, useRef, useState } from "react";
import type { EChartsOption } from "echarts";
import { ArrowUpDown, Camera, ChevronDown, ChevronRight } from "lucide-react";
import { EChartWrapper } from "@/components/charts/EChartWrapper";
import { exportEChartContainerAsPng } from "@/lib/exportChart";
import {
  computeGlobalSectorsComparison,
  computeIndexRankings,
  computeSectorMap,
  getGlobalStocksUniverse,
  type GlobalStockEntry,
  type MacroTimeframe,
} from "@/lib/quant/macro";
import { formatSignedPct } from "@/lib/utils";

interface MacroViewProps {
  onJumpToSymbol: (symbol: string) => void;
}

type ConstituentLens = "momentum" | "ratios" | "value-gen" | "fair-value";
type SortField = keyof Pick<
  GlobalStockEntry,
  | "marketCapB"
  | "ret1d"
  | "ret1w"
  | "ret1m"
  | "ret3m"
  | "ret6m"
  | "ret1y"
  | "ret5y"
  | "pe"
  | "evSales"
  | "roe"
  | "debtEquity"
  | "shareholdersYieldPct"
  | "fairValueUpsidePct"
  | "ruleOf40"
>;

const DONUT_COLORS = ["#3B82F6", "#10B981", "#8B5CF6", "#F59E0B", "#06B6D4", "#EC4899", "#F43F5E", "#84CC16"];

export function MacroView({ onJumpToSymbol }: MacroViewProps) {
  const [tab, setTab] = useState<"sectors" | "global-sectors" | "indices">("sectors");
  const [timeframe, setTimeframe] = useState<MacroTimeframe>("3M");
  const [expandedIndex, setExpandedIndex] = useState<string>("FOREXCOM:SPXUSD");

  // Global Sectors state
  const [topN, setTopN] = useState<10 | 30 | 50>(30);
  const [globalRegion, setGlobalRegion] = useState<"All" | "North America" | "Europe" | "Asia-Pacific">("All");
  const [globalSector, setGlobalSector] = useState<string>("All");

  // Expanded Index Constituent Rankings state
  const [selectedIndexCode, setSelectedIndexCode] = useState<string>("SPX");
  const [constituentLens, setConstituentLens] = useState<ConstituentLens>("momentum");
  const [sortField, setSortField] = useState<SortField>("ret1y");
  const [sortDesc, setSortDesc] = useState<boolean>(true);

  const sectorChartBoxRef = useRef<HTMLDivElement | null>(null);
  const donutChartBoxRef = useRef<HTMLDivElement | null>(null);

  const sectorData = useMemo(() => computeSectorMap(timeframe), [timeframe]);
  const indexRankings = useMemo(() => computeIndexRankings(), []);
  const allGlobalSectors = useMemo(() => {
    const s = new Set(getGlobalStocksUniverse().map((g) => g.sector));
    return ["All", ...Array.from(s).sort()];
  }, []);

  const globalComparison = useMemo(
    () =>
      computeGlobalSectorsComparison({
        topN,
        region: globalRegion,
        sector: globalSector,
      }),
    [topN, globalRegion, globalSector]
  );

  const activeIndexObj =
    indexRankings.find((i) => i.code === selectedIndexCode) ?? indexRankings[0];

  const sortedConstituents = useMemo(() => {
    const list = [...(activeIndexObj?.constituentStocks ?? [])];
    return list.sort((a, b) => {
      const av = a[sortField];
      const bv = b[sortField];
      return sortDesc ? bv - av : av - bv;
    });
  }, [activeIndexObj, sortField, sortDesc]);

  const handleSort = (field: SortField) => {
    if (sortField === field) setSortDesc((d) => !d);
    else {
      setSortField(field);
      setSortDesc(true);
    }
  };

  const sectorChartOption: EChartsOption = useMemo(() => {
    return {
      animation: false,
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

  const countryDonutOption: EChartsOption = useMemo(() => {
    return {
      animation: false,
      backgroundColor: "transparent",
      tooltip: {
        trigger: "item",
        backgroundColor: "#0B0E14",
        borderColor: "rgba(255,255,255,0.12)",
        textStyle: { color: "#E2E8F0", fontSize: 12 },
        formatter: "{b}: {c}%",
      },
      legend: {
        orient: "vertical",
        right: 8,
        top: "middle",
        textStyle: { color: "#94A3B8", fontSize: 11 },
      },
      series: [
        {
          name: "Country Weight",
          type: "pie",
          radius: ["48%", "74%"],
          center: ["36%", "50%"],
          label: { show: false },
          data: globalComparison.countryWeights.map((cw, idx) => ({
            name: cw.country,
            value: cw.weightPct,
            itemStyle: { color: DONUT_COLORS[idx % DONUT_COLORS.length] },
          })),
        },
      ],
    };
  }, [globalComparison.countryWeights]);

  const cyclePhases: Array<"Early Expansion" | "Mid-Cycle" | "Late-Cycle" | "Contraction"> = [
    "Early Expansion",
    "Mid-Cycle",
    "Late-Cycle",
    "Contraction",
  ];

  return (
    <div data-testid="macro-view" className="space-y-6">
      {/* Header & Clean 3-Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Macro Intelligence</h1>
          <p className="mt-1 text-sm text-slate-400">
            US Sector Rotation, Global Sectors &amp; Industries Comparator, and 8-Index Constituent
            Rankings.
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center rounded-lg bg-[#12161F] border border-white/[0.08] p-0.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setTab("sectors")}
            data-testid="macro-tab-sectors"
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition ${
              tab === "sectors" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            Sector Map
          </button>
          <button
            type="button"
            onClick={() => setTab("global-sectors")}
            data-testid="macro-tab-global-sectors"
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition ${
              tab === "global-sectors" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            Global Sectors
          </button>
          <button
            type="button"
            onClick={() => setTab("indices")}
            data-testid="macro-tab-indices"
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition ${
              tab === "indices" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            Index Rankings
          </button>
        </div>
      </div>

      {/* ================= TAB 1: US SECTOR MAP ================= */}
      {tab === "sectors" && (
        <div className="space-y-6">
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
      )}

      {/* ================= TAB 2: GLOBAL SECTORS & INDUSTRIES COMPARATOR ================= */}
      {tab === "global-sectors" && (
        <div data-testid="global-sectors-panel" className="space-y-6">
          {/* Filters: Top 10/30/50 + Region + Sector */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="inline-flex items-center rounded-lg bg-[#12161F] border border-white/[0.08] p-0.5">
                {([10, 30, 50] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setTopN(n)}
                    data-testid={`global-top-${n}`}
                    className={`px-3 py-1 rounded-md font-medium cursor-pointer ${
                      topN === n ? "bg-white/10 text-white" : "text-slate-400"
                    }`}
                  >
                    Top {n}
                  </button>
                ))}
              </div>

              <select
                value={globalRegion}
                onChange={(e) => setGlobalRegion(e.target.value as typeof globalRegion)}
                aria-label="Filter geography"
                className="rounded-lg bg-[#12161F] border border-white/[0.08] px-3 py-1.5 text-white"
              >
                <option value="All">All Regions</option>
                <option value="North America">North America</option>
                <option value="Europe">Europe</option>
                <option value="Asia-Pacific">Asia-Pacific</option>
              </select>

              <select
                value={globalSector}
                onChange={(e) => setGlobalSector(e.target.value)}
                aria-label="Filter global sector"
                className="rounded-lg bg-[#12161F] border border-white/[0.08] px-3 py-1.5 text-white"
              >
                {allGlobalSectors.map((s) => (
                  <option key={s} value={s}>
                    {s === "All" ? "All Sectors" : s}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-4 text-xs font-mono-num text-slate-400">
              <span>Avg FV <strong className="text-[#10B981]">{formatSignedPct(globalComparison.avgFairValuePct, 1)}</strong></span>
              <span>Avg P/E <strong className="text-white">{globalComparison.avgPe}x</strong></span>
              <span>Avg EV/S <strong className="text-white">{globalComparison.avgEvSales}x</strong></span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Country-Weight Donut Chart */}
            <div className="lg:col-span-5 rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-white">Country Market-Cap Weights</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {globalComparison.stocks.length} global leaders · {globalSector} ({globalRegion})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    exportEChartContainerAsPng(
                      donutChartBoxRef.current,
                      `Forecaster_GlobalSectors_Top${topN}.png`,
                      `Global Sectors Country Weights (Top ${topN})`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-2.5 py-1.5 text-xs text-slate-300 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  PNG
                </button>
              </div>
              <div ref={donutChartBoxRef} data-testid="global-country-donut" className="h-[260px] w-full">
                <EChartWrapper option={countryDonutOption} />
              </div>
            </div>

            {/* Global Peers Table */}
            <div className="lg:col-span-7 rounded-xl bg-[#12161F] border border-white/[0.08] overflow-hidden">
              <div className="px-6 py-4 border-b border-white/[0.08] text-xs text-slate-400">
                Global Sector &amp; Industry Comparator ({globalComparison.stocks.length} companies)
              </div>
              <div className="overflow-x-auto max-h-[340px] overflow-y-auto terminal-scroll">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-slate-400">
                      <th className="py-2.5 px-4">Company</th>
                      <th className="py-2.5 px-3">Country / Industry</th>
                      <th className="py-2.5 px-3 text-right">Mkt Cap</th>
                      <th className="py-2.5 px-3 text-right">P/E · EV/S</th>
                      <th className="py-2.5 px-3 text-right">FV Upside</th>
                      <th className="py-2.5 px-4 text-right">1Y Ret</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {globalComparison.stocks.map((st) => (
                      <tr
                        key={st.symbol}
                        onClick={() => onJumpToSymbol(st.symbol)}
                        className="hover:bg-white/[0.03] cursor-pointer"
                      >
                        <td className="py-2.5 px-4">
                          <div className="font-mono-num font-semibold text-white">{st.ticker}</div>
                          <div className="text-[11px] text-slate-400 truncate max-w-[140px]">{st.name}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="text-slate-200">{st.country}</div>
                          <div className="text-[11px] text-slate-500">{st.industry}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num text-white">
                          ${st.marketCapB >= 1000 ? `${(st.marketCapB / 1000).toFixed(2)}T` : `${st.marketCapB.toFixed(0)}B`}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num text-slate-300">
                          {st.pe.toFixed(1)}x · {st.evSales.toFixed(1)}x
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono-num font-semibold ${
                            st.fairValueUpsidePct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                          }`}
                        >
                          {formatSignedPct(st.fairValueUpsidePct, 1)}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono-num ${
                            st.ret1y >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                          }`}
                        >
                          {formatSignedPct(st.ret1y, 1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 3: EXPANDED INDEX RANKINGS (8 INDICES + SORTABLE CONSTITUENTS) ================= */}
      {tab === "indices" && (
        <div className="space-y-6">
          <div
            data-testid="index-rankings-table"
            className="rounded-xl bg-[#12161F] border border-white/[0.08] overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-white/[0.08]">
              <h2 className="text-sm font-semibold text-white">
                Global Index Fair Value &amp; Quality Rankings (8 Benchmarks)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                FTSE MIB, FTSE 100, DAX 40, Euro Stoxx 50, Nikkei 225, NASDAQ 100, S&amp;P 500, and
                Dow Jones — click any index to expand sector weights
              </p>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {indexRankings.map((idxRow) => {
                const isExpanded = expandedIndex === idxRow.symbol;
                return (
                  <div key={idxRow.symbol}>
                    <div
                      onClick={() => {
                        setExpandedIndex(isExpanded ? "" : idxRow.symbol);
                        setSelectedIndexCode(idxRow.code);
                      }}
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

          {/* Sortable Constituent Rankings Panel (Momentum 1D..5Y | Ratios | Value Gen | Fair Value) */}
          <div
            data-testid="index-constituents-panel"
            className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Constituent Rankings · {activeIndexObj?.name}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Click any column header to sort constituents by Momentum, Valuation Ratios, Value
                  Generation, or Fair Value
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedIndexCode}
                  onChange={(e) => setSelectedIndexCode(e.target.value)}
                  aria-label="Select benchmark index"
                  className="rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-1.5 text-xs text-white"
                >
                  {indexRankings.map((i) => (
                    <option key={i.code} value={i.code}>
                      {i.name} ({i.region})
                    </option>
                  ))}
                </select>

                <div className="inline-flex flex-wrap items-center rounded-lg bg-[#0B0E14] border border-white/[0.08] p-0.5">
                  {(
                    [
                      { id: "momentum", label: "Momentum (1D–5Y)", defaultSort: "ret1y" as const },
                      { id: "ratios", label: "Ratios", defaultSort: "pe" as const },
                      { id: "value-gen", label: "Value Generation", defaultSort: "shareholdersYieldPct" as const },
                      { id: "fair-value", label: "Fair Value", defaultSort: "fairValueUpsidePct" as const },
                    ] as const
                  ).map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => {
                        setConstituentLens(l.id);
                        setSortField(l.defaultSort);
                        setSortDesc(true);
                      }}
                      data-testid={`constituent-lens-${l.id}`}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                        constituentLens === l.id ? "bg-white/10 text-white" : "text-slate-400"
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] text-slate-400">
                    <th className="py-2.5 pr-4">Constituent</th>
                    {constituentLens === "momentum" && (
                      <>
                        {(
                          [
                            ["ret1d", "1D"],
                            ["ret1w", "1W"],
                            ["ret1m", "1M"],
                            ["ret3m", "3M"],
                            ["ret6m", "6M"],
                            ["ret1y", "1Y"],
                            ["ret5y", "5Y"],
                          ] as const
                        ).map(([f, lbl]) => (
                          <th key={f} className="py-2.5 px-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleSort(f)}
                              className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                            >
                              {lbl}
                              <ArrowUpDown className="w-3 h-3" />
                            </button>
                          </th>
                        ))}
                      </>
                    )}

                    {constituentLens === "ratios" && (
                      <>
                        {(
                          [
                            ["pe", "P/E"],
                            ["evSales", "EV/Sales"],
                            ["roe", "ROE %"],
                            ["debtEquity", "Debt/Eq"],
                            ["shareholdersYieldPct", "Sh. Yield"],
                          ] as const
                        ).map(([f, lbl]) => (
                          <th key={f} className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleSort(f)}
                              className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                            >
                              {lbl}
                              <ArrowUpDown className="w-3 h-3" />
                            </button>
                          </th>
                        ))}
                      </>
                    )}

                    {constituentLens === "value-gen" && (
                      <>
                        <th className="py-2.5 px-3 text-right">
                          <button type="button" onClick={() => handleSort("shareholdersYieldPct")} className="inline-flex items-center gap-1 hover:text-white cursor-pointer">
                            Shareholders Yield <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                        <th className="py-2.5 px-3 text-right">
                          <button type="button" onClick={() => handleSort("roe")} className="inline-flex items-center gap-1 hover:text-white cursor-pointer">
                            ROE % <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                        <th className="py-2.5 px-3 text-right">
                          <button type="button" onClick={() => handleSort("ruleOf40")} className="inline-flex items-center gap-1 hover:text-white cursor-pointer">
                            Rule of 40 <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                        <th className="py-2.5 px-3 text-right">
                          <button type="button" onClick={() => handleSort("marketCapB")} className="inline-flex items-center gap-1 hover:text-white cursor-pointer">
                            Market Cap <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                      </>
                    )}

                    {constituentLens === "fair-value" && (
                      <>
                        <th className="py-2.5 px-3 text-right">
                          <button type="button" onClick={() => handleSort("fairValueUpsidePct")} className="inline-flex items-center gap-1 hover:text-white cursor-pointer">
                            Fair Value Upside <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                        <th className="py-2.5 px-3 text-right">
                          <button type="button" onClick={() => handleSort("ruleOf40")} className="inline-flex items-center gap-1 hover:text-white cursor-pointer">
                            Rule of 40 <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                        <th className="py-2.5 px-3 text-right">
                          <button type="button" onClick={() => handleSort("evSales")} className="inline-flex items-center gap-1 hover:text-white cursor-pointer">
                            EV/Sales <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                        <th className="py-2.5 px-3 text-right">
                          <button type="button" onClick={() => handleSort("ret1y")} className="inline-flex items-center gap-1 hover:text-white cursor-pointer">
                            1Y Return <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] font-mono-num">
                  {sortedConstituents.map((st) => (
                    <tr
                      key={st.symbol}
                      onClick={() => onJumpToSymbol(st.symbol)}
                      className="hover:bg-white/[0.03] cursor-pointer"
                    >
                      <td className="py-2.5 pr-4 font-sans">
                        <span className="font-mono-num font-semibold text-white mr-2">{st.ticker}</span>
                        <span className="text-slate-400">{st.name}</span>
                      </td>

                      {constituentLens === "momentum" &&
                        ([st.ret1d, st.ret1w, st.ret1m, st.ret3m, st.ret6m, st.ret1y, st.ret5y]).map(
                          (v, i) => (
                            <td
                              key={i}
                              className={`py-2.5 px-2.5 text-right ${
                                v >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                              }`}
                            >
                              {formatSignedPct(v, 1)}
                            </td>
                          )
                        )}

                      {constituentLens === "ratios" && (
                        <>
                          <td className="py-2.5 px-3 text-right text-white">{st.pe.toFixed(1)}x</td>
                          <td className="py-2.5 px-3 text-right text-slate-300">{st.evSales.toFixed(2)}x</td>
                          <td className="py-2.5 px-3 text-right text-[#10B981]">{st.roe.toFixed(1)}%</td>
                          <td className="py-2.5 px-3 text-right text-slate-300">{st.debtEquity.toFixed(2)}x</td>
                          <td
                            className={`py-2.5 px-3 text-right font-semibold ${
                              st.shareholdersYieldPct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                            }`}
                          >
                            {formatSignedPct(st.shareholdersYieldPct, 2)}
                          </td>
                        </>
                      )}

                      {constituentLens === "value-gen" && (
                        <>
                          <td
                            className={`py-2.5 px-3 text-right font-semibold ${
                              st.shareholdersYieldPct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                            }`}
                          >
                            {formatSignedPct(st.shareholdersYieldPct, 2)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-white">{st.roe.toFixed(1)}%</td>
                          <td className="py-2.5 px-3 text-right text-slate-300">{st.ruleOf40.toFixed(1)}%</td>
                          <td className="py-2.5 px-3 text-right text-slate-300">${st.marketCapB.toFixed(0)}B</td>
                        </>
                      )}

                      {constituentLens === "fair-value" && (
                        <>
                          <td
                            className={`py-2.5 px-3 text-right font-semibold ${
                              st.fairValueUpsidePct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                            }`}
                          >
                            {formatSignedPct(st.fairValueUpsidePct, 1)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-white">{st.ruleOf40.toFixed(1)}%</td>
                          <td className="py-2.5 px-3 text-right text-slate-300">{st.evSales.toFixed(2)}x</td>
                          <td
                            className={`py-2.5 px-3 text-right ${
                              st.ret1y >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                            }`}
                          >
                            {formatSignedPct(st.ret1y, 1)}
                          </td>
                        </>
                      )}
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
