"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { EChartsOption } from "echarts";
import {
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  MapPin,
  RotateCcw,
  Search,
  Upload,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { EChartWrapper } from "@/components/charts/EChartWrapper";
import { ValuationGauge } from "@/components/charts/ValuationGauge";
import { TradingViewEmbedWidget } from "@/components/tradingview/TradingViewEmbedWidget";
import { localDb, type QualitativeScoreData, type ValuationOverride } from "@/lib/db";
import { exportEChartContainerAsPng } from "@/lib/exportChart";
import type { MarketInstrument } from "@/lib/markets";
import { findEarningsForSymbol } from "@/lib/quant/calendar";
import {
  averageQualitativeScore,
  computeFundamentalsDetail,
  parseKpiImport,
  type KpiSegmentsPayload,
} from "@/lib/quant/fundamentals";
import type { LocalValuationResult } from "@/lib/quant/valuation";
import { formatSignedPct } from "@/lib/utils";

type ValSubTab =
  | "models"
  | "rule40"
  | "value-gen"
  | "kpi-segments"
  | "qualitative"
  | "ratios"
  | "statements";

interface ValuationQualityTabProps {
  instrument: MarketInstrument;
  valuation: LocalValuationResult;
  override: ValuationOverride;
  onUpdateOverride: (next: ValuationOverride) => void;
  onResetOverride: () => void;
  onOpenEarnings?: (symbol: string) => void;
}

const SLICE_COLORS = ["#3B82F6", "#10B981", "#8B5CF6", "#F59E0B", "#06B6D4", "#EC4899"];

export function ValuationQualityTab({
  instrument,
  valuation,
  override,
  onUpdateOverride,
  onResetOverride,
  onOpenEarnings,
}: ValuationQualityTabProps) {
  const [subTab, setSubTab] = useState<ValSubTab>("models");
  const [expandedModel, setExpandedModel] = useState<string | null>(null);
  const [showPiotroski, setShowPiotroski] = useState(true);

  const [r40Freq, setR40Freq] = useState<"annual" | "quarterly">("annual");
  const [ratioSearch, setRatioSearch] = useState("");
  const [ratioCat, setRatioCat] = useState<
    "All" | "Valuation" | "Profitability" | "Liquidity" | "Leverage"
  >("All");
  const [selectedMetricId, setSelectedMetricId] = useState<string>("revenue");

  // KPI & Segments state (SQLite backed + JSON/CSV import)
  const [kpiDimension, setKpiDimension] = useState<"segments" | "geographies" | "products">(
    "segments"
  );
  const [customKpi, setCustomKpi] = useState<KpiSegmentsPayload | null>(null);
  const [kpiNotice, setKpiNotice] = useState<string | null>(null);
  const kpiFileRef = useRef<HTMLInputElement | null>(null);

  // Qualitative Scoreboard state (SQLite persisted)
  const fundamentals = useMemo(
    () => computeFundamentalsDetail(instrument.symbol),
    [instrument.symbol]
  );
  const [qualScores, setQualScores] = useState<QualitativeScoreData>(
    fundamentals.defaultQualitative
  );
  const [qualSavedMsg, setQualSavedMsg] = useState(false);

  // Chart refs for PNG snapshot export
  const evSalesBoxRef = useRef<HTMLDivElement | null>(null);
  const r40BoxRef = useRef<HTMLDivElement | null>(null);
  const valueGenBoxRef = useRef<HTMLDivElement | null>(null);
  const kpiBoxRef = useRef<HTMLDivElement | null>(null);
  const qualBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    setCustomKpi(null);
    setKpiNotice(null);
    setQualScores(fundamentals.defaultQualitative);
    Promise.all([
      localDb.getQualitativeScore(instrument.symbol),
      localDb.getKpiSegments<KpiSegmentsPayload>(instrument.symbol),
    ]).then(([savedQual, savedKpi]) => {
      if (cancelled) return;
      if (savedQual) setQualScores(savedQual);
      if (savedKpi) setCustomKpi(savedKpi);
    });
    return () => {
      cancelled = true;
    };
  }, [instrument.symbol, fundamentals.defaultQualitative]);

  const upcomingEarnings = useMemo(
    () => findEarningsForSymbol(instrument.symbol),
    [instrument.symbol]
  );

  const activeKpi = customKpi ?? fundamentals.kpiSegments;
  const activeSlices = activeKpi[kpiDimension];

  const r40Series =
    r40Freq === "annual" ? fundamentals.ruleOf40Annual : fundamentals.ruleOf40Quarterly;

  // EV/Sales Historical Band ECharts Option
  const evSalesOption: EChartsOption = useMemo(() => {
    const band = valuation.evSalesBand;
    if (!band) return {};
    const years = band.series.map((s) => s.year);
    return {
      animation: false,
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#0B0E14",
        borderColor: "rgba(255,255,255,0.12)",
        textStyle: { color: "#E2E8F0", fontSize: 12 },
      },
      legend: { top: 0, right: 0, textStyle: { color: "#94A3B8", fontSize: 11 } },
      grid: { left: 52, right: 18, top: 34, bottom: 26 },
      xAxis: {
        type: "category",
        data: years,
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.1)" } },
        axisLabel: { color: "#94A3B8", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        scale: true,
        axisLabel: { color: "#94A3B8", fontSize: 11, formatter: "${value}" },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
      },
      series: [
        {
          name: `5Y High (${band.hist5yHighEvSales.toFixed(1)}x)`,
          type: "line",
          showSymbol: false,
          itemStyle: { color: "#F43F5E" },
          lineStyle: { color: "#F43F5E", width: 1.5, type: "dashed" },
          data: band.series.map((s) => s.impliedHighPrice),
        },
        {
          name: `5Y Mid (${band.hist5yAvgEvSales.toFixed(1)}x)`,
          type: "line",
          showSymbol: false,
          itemStyle: { color: "#3B82F6" },
          lineStyle: { color: "#3B82F6", width: 1.8, type: "dotted" },
          data: band.series.map((s) => s.impliedMidPrice),
        },
        {
          name: `5Y Low (${band.hist5yLowEvSales.toFixed(1)}x)`,
          type: "line",
          showSymbol: false,
          itemStyle: { color: "#10B981" },
          lineStyle: { color: "#10B981", width: 1.5, type: "dashed" },
          data: band.series.map((s) => s.impliedLowPrice),
        },
        {
          name: "Share Price",
          type: "line",
          symbolSize: 7,
          itemStyle: { color: "#F8FAFC" },
          lineStyle: { color: "#F8FAFC", width: 2.3 },
          data: band.series.map((s) => s.actualPrice),
        },
      ],
    };
  }, [valuation.evSalesBand]);

  // Rule of 40 ECharts Option
  const r40Option: EChartsOption = useMemo(() => {
    const periods = r40Series.map((p) => p.period);
    return {
      animation: false,
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#0B0E14",
        borderColor: "rgba(255,255,255,0.12)",
        textStyle: { color: "#E2E8F0", fontSize: 12 },
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [];
          if (!list.length) return "";
          const idx = list[0].dataIndex as number;
          const row = r40Series[idx];
          if (!row) return "";
          return `<div style="font-weight:600;margin-bottom:4px">${row.period} · Rule of 40: <span style="color:${
            row.score >= 40 ? "#10B981" : "#F43F5E"
          }">${row.score.toFixed(1)}%</span></div>
            <div>Revenue Growth: <b>${row.revenueGrowthPct.toFixed(1)}%</b></div>
            <div>FCF Margin: <b>${row.fcfMarginPct.toFixed(1)}%</b></div>`;
        },
      },
      legend: { top: 0, right: 0, textStyle: { color: "#94A3B8", fontSize: 11 } },
      grid: { left: 46, right: 20, top: 36, bottom: 28 },
      xAxis: {
        type: "category",
        data: periods,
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
          name: "Revenue Growth (%)",
          type: "bar",
          stack: "r40",
          barMaxWidth: 36,
          itemStyle: { color: "#3B82F6", borderRadius: [0, 0, 2, 2] },
          data: r40Series.map((p) => p.revenueGrowthPct),
        },
        {
          name: "FCF Margin (%)",
          type: "bar",
          stack: "r40",
          barMaxWidth: 36,
          itemStyle: { color: "#10B981", borderRadius: [3, 3, 0, 0] },
          data: r40Series.map((p) => p.fcfMarginPct),
          markLine: {
            symbol: "none",
            silent: true,
            lineStyle: { color: "#F59E0B", type: "dashed", width: 1.5 },
            label: {
              formatter: "40% Benchmark",
              color: "#F59E0B",
              position: "insideEndTop",
              fontSize: 11,
            },
            data: [{ yAxis: 40 }],
          },
        },
      ],
    };
  }, [r40Series]);

  // Value Generation (10Y Shares Outstanding + Shareholders Yield) Chart
  const valueGenOption: EChartsOption = useMemo(() => {
    const hist = fundamentals.valueGeneration.history;
    return {
      animation: false,
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#0B0E14",
        borderColor: "rgba(255,255,255,0.12)",
        textStyle: { color: "#E2E8F0", fontSize: 12 },
      },
      legend: { top: 0, right: 0, textStyle: { color: "#94A3B8", fontSize: 11 } },
      grid: { left: 56, right: 52, top: 36, bottom: 28 },
      xAxis: {
        type: "category",
        data: hist.map((h) => h.year),
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.1)" } },
        axisLabel: { color: "#94A3B8", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          scale: true,
          axisLabel: { color: "#94A3B8", fontSize: 11, formatter: "{value}M" },
          splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
        },
        {
          type: "value",
          axisLabel: { color: "#94A3B8", fontSize: 11, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Shares Outstanding (M)",
          type: "bar",
          barMaxWidth: 28,
          itemStyle: { color: "rgba(59, 130, 246, 0.55)", borderRadius: [3, 3, 0, 0] },
          data: hist.map((h) => h.sharesOutstandingM),
        },
        {
          name: "Shareholders Yield (%)",
          type: "line",
          yAxisIndex: 1,
          symbolSize: 7,
          itemStyle: { color: "#10B981" },
          lineStyle: { color: "#10B981", width: 2.2 },
          data: hist.map((h) => h.shareholdersYieldPct),
        },
        {
          name: "Net Buyback Yield (%)",
          type: "line",
          yAxisIndex: 1,
          showSymbol: false,
          itemStyle: { color: "#F59E0B" },
          lineStyle: { color: "#F59E0B", width: 1.6, type: "dashed" },
          data: hist.map((h) => h.netBuybackYieldPct),
        },
      ],
    };
  }, [fundamentals.valueGeneration]);

  // KPI & Segments Stacked Bar Option
  const kpiOption: EChartsOption = useMemo(() => {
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
      legend: { bottom: 0, textStyle: { color: "#94A3B8", fontSize: 11 } },
      grid: { left: 60, right: 18, top: 20, bottom: 48 },
      xAxis: {
        type: "category",
        data: activeKpi.years,
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.1)" } },
        axisLabel: { color: "#94A3B8", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: "#94A3B8", fontSize: 11, formatter: "${value}M" },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
      },
      series: activeSlices.map((sl, i) => ({
        name: sl.name,
        type: "bar",
        stack: "kpi",
        barMaxWidth: 38,
        itemStyle: { color: SLICE_COLORS[i % SLICE_COLORS.length] },
        data: sl.history,
      })),
    };
  }, [activeKpi.years, activeSlices]);

  // Qualitative Peer Comparison Grouped Bar Option
  const qualOption: EChartsOption = useMemo(() => {
    const pillars = [
      "Brand Power",
      "Pricing Power",
      "Competitive Moat",
      "Management",
      "Switching / Network",
    ];
    const peerA = fundamentals.qualitativePeers[0];
    const peerB = fundamentals.qualitativePeers[1];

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
      legend: { top: 0, right: 0, textStyle: { color: "#94A3B8", fontSize: 11 } },
      grid: { left: 40, right: 16, top: 34, bottom: 28 },
      xAxis: {
        type: "category",
        data: pillars,
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.1)" } },
        axisLabel: { color: "#94A3B8", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 10,
        axisLabel: { color: "#94A3B8", fontSize: 11 },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
      },
      series: [
        {
          name: `${instrument.ticker} (Editable)`,
          type: "bar",
          barMaxWidth: 22,
          itemStyle: { color: "#3B82F6", borderRadius: [3, 3, 0, 0] },
          data: [
            qualScores.brandPower,
            qualScores.pricingPower,
            qualScores.competitiveMoat,
            qualScores.managementQuality,
            qualScores.switchingCosts,
          ],
        },
        ...(peerA
          ? [
              {
                name: peerA.ticker,
                type: "bar" as const,
                barMaxWidth: 22,
                itemStyle: { color: "#10B981", borderRadius: [3, 3, 0, 0] },
                data: [
                  peerA.scores.brandPower,
                  peerA.scores.pricingPower,
                  peerA.scores.competitiveMoat,
                  peerA.scores.managementQuality,
                  peerA.scores.switchingCosts,
                ],
              },
            ]
          : []),
        ...(peerB
          ? [
              {
                name: peerB.ticker,
                type: "bar" as const,
                barMaxWidth: 22,
                itemStyle: { color: "#64748B", borderRadius: [3, 3, 0, 0] },
                data: [
                  peerB.scores.brandPower,
                  peerB.scores.pricingPower,
                  peerB.scores.competitiveMoat,
                  peerB.scores.managementQuality,
                  peerB.scores.switchingCosts,
                ],
              },
            ]
          : []),
      ],
    };
  }, [instrument.ticker, qualScores, fundamentals.qualitativePeers]);

  const filteredRatios = useMemo(() => {
    const q = ratioSearch.trim().toLowerCase();
    return fundamentals.ratios.filter((r) => {
      if (ratioCat !== "All" && r.category !== ratioCat) return false;
      if (q && !r.name.toLowerCase().includes(q) && !r.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [fundamentals.ratios, ratioSearch, ratioCat]);

  const activeMetric =
    fundamentals.rawMetrics.find((m) => m.id === selectedMetricId) ?? fundamentals.rawMetrics[0];

  const metricChartOption: EChartsOption = useMemo(() => {
    return {
      animation: false,
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#0B0E14",
        borderColor: "rgba(255,255,255,0.12)",
        textStyle: { color: "#E2E8F0", fontSize: 12 },
      },
      grid: { left: 54, right: 16, top: 18, bottom: 26 },
      xAxis: {
        type: "category",
        data: activeMetric.history.map((h) => h.year),
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.1)" } },
        axisLabel: { color: "#94A3B8", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: "#94A3B8", fontSize: 11 },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
      },
      series: [
        {
          name: activeMetric.name,
          type: "bar",
          barMaxWidth: 34,
          itemStyle: { color: "#3B82F6", borderRadius: [4, 4, 0, 0] },
          data: activeMetric.history.map((h) => h.value),
        },
      ],
    };
  }, [activeMetric]);

  const toggleModel = (id: string) => {
    const next = override.enabledModels.includes(id)
      ? override.enabledModels.filter((m) => m !== id)
      : [...override.enabledModels, id];
    onUpdateOverride({ ...override, enabledModels: next });
  };

  const handleKpiUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseKpiImport(text, file.name);
    if (parsed) {
      setCustomKpi(parsed);
      await localDb.saveKpiSegments(instrument.symbol, parsed);
      setKpiNotice(`Imported & persisted "${file.name}" to SQLite.`);
    } else {
      setKpiNotice("Invalid KPI JSON/CSV format. Expected category,name,revenue_m,yoy_growth_pct.");
    }
    e.target.value = "";
  };

  const handleSaveQualScore = async (next: QualitativeScoreData) => {
    setQualScores(next);
    await localDb.saveQualitativeScore(instrument.symbol, next);
    setQualSavedMsg(true);
    setTimeout(() => setQualSavedMsg(false), 1500);
  };

  if (!instrument.isEquity || !valuation.isEquity) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
          <h2 className="text-base font-semibold text-white">
            {instrument.symbol} · Non-Equity Instrument ({instrument.category.toUpperCase()})
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Corporate cash-flow valuation models (DCF, EVA, Peter Lynch, EV/Sales, Rule of 40,
            Value Generation) apply to equities. Inspect live TradingView Technicals below or switch
            to Seasonality &amp; Pattern, Mood &amp; Drawdown, or Smart Money COT.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-white">Technical Analysis Gauge</h3>
            <TradingViewEmbedWidget
              height={420}
              scriptUrl="https://s3.tradingview.com/external-embedding/embed-widget-technical-analysis.js"
              config={{
                interval: "1D",
                width: "100%",
                isTransparent: true,
                height: 420,
                symbol: instrument.symbol,
                showIntervalTabs: true,
                displayMode: "single",
                locale: "en",
                colorTheme: "dark",
              }}
            />
          </div>

          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-white">Symbol Profile</h3>
            <TradingViewEmbedWidget
              height={420}
              scriptUrl="https://s3.tradingview.com/external-embedding/embed-widget-symbol-profile.js"
              config={{
                width: "100%",
                height: 420,
                isTransparent: true,
                colorTheme: "dark",
                symbol: instrument.symbol,
                locale: "en",
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  const prof = fundamentals.profile;
  const vg = fundamentals.valueGeneration;

  return (
    <div className="space-y-6">
      {/* Dedicated Equity Company Profile Card */}
      <div
        data-testid="company-profile-card"
        className="rounded-xl bg-[#12161F] border border-white/[0.08] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-lg font-semibold text-white">{prof.companyName}</h1>
            <span className="rounded-full bg-[#3B82F6]/15 text-[#3B82F6] px-2.5 py-0.5 text-xs font-medium">
              {prof.sector}
            </span>
            <span className="text-xs text-slate-400">{prof.industry}</span>
          </div>
          <p className="text-xs text-slate-400 max-w-3xl leading-relaxed">{prof.description}</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 shrink-0 text-xs border-t lg:border-t-0 lg:border-l border-white/[0.08] pt-3 lg:pt-0 lg:pl-5">
          <div>
            <div className="text-slate-500 flex items-center gap-1">
              <UserCheck className="w-3 h-3" /> CEO
            </div>
            <div className="mt-0.5 font-medium text-white truncate">{prof.ceo}</div>
          </div>
          <div>
            <div className="text-slate-500 flex items-center gap-1">
              <MapPin className="w-3 h-3" /> Headquarters
            </div>
            <div className="mt-0.5 font-medium text-white truncate">{prof.headquarters}</div>
          </div>
          <div>
            <div className="text-slate-500 flex items-center gap-1">
              <Users className="w-3 h-3" /> Employees
            </div>
            <div className="mt-0.5 font-mono-num font-medium text-white">
              {prof.employees.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-slate-500 flex items-center gap-1">
              <Building2 className="w-3 h-3" /> Website
            </div>
            <a
              href={prof.website}
              target="_blank"
              rel="noreferrer"
              className="mt-0.5 inline-flex items-center gap-1 font-medium text-[#3B82F6] hover:underline truncate"
            >
              {prof.website.replace(/^https?:\/\/(www\.)?/, "").split("/")[0]}
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </div>
        </div>
      </div>

      {/* Compact Sub-Tab Bar + Next Earnings Shortcut */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center rounded-lg bg-[#12161F] border border-white/[0.08] p-0.5">
          {(
            [
              { id: "models", label: "Fair Value & Quality" },
              { id: "rule40", label: "Rule of 40" },
              { id: "value-gen", label: "Value Generation" },
              { id: "kpi-segments", label: "KPI & Segments" },
              { id: "qualitative", label: "Qualitative" },
              { id: "ratios", label: "Ratios & Raw Data" },
              { id: "statements", label: "Raw Statements" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              data-testid={`val-subtab-${t.id}`}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition ${
                subTab === t.id ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {upcomingEarnings && onOpenEarnings && (
            <button
              type="button"
              onClick={() => onOpenEarnings(instrument.symbol)}
              data-testid="jump-next-earnings-btn"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B82F6]/15 hover:bg-[#3B82F6]/25 border border-[#3B82F6]/30 px-3 py-1.5 text-xs font-medium text-[#3B82F6] cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5" />
              Next Earnings: {upcomingEarnings.date} →
            </button>
          )}
          {subTab === "models" && (
            <button
              type="button"
              onClick={onResetOverride}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#12161F] hover:bg-white/[0.06] border border-white/[0.08] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Overrides
            </button>
          )}
        </div>
      </div>

      {/* ================= SUB-TAB 1: FAIR VALUE & QUALITY ================= */}
      {subTab === "models" && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-xl bg-[#12161F] border border-white/[0.08] p-6 flex flex-col justify-between gap-5">
              <div>
                <h2 className="text-sm font-semibold text-white">Composite Fair Value</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {valuation.activeModelIds.length} of 4 models enabled · Persisted to SQLite
                </p>
              </div>

              <ValuationGauge
                mispricingPct={valuation.mispricingPct}
                fairValue={valuation.compositeFairValue}
                currentPrice={valuation.currentPrice}
                verdict={valuation.verdict}
              />

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-4 border-t border-white/[0.08]">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">WACC %</label>
                  <input
                    type="number"
                    step="0.2"
                    value={override.waccPct ?? valuation.waccPct}
                    onChange={(e) =>
                      onUpdateOverride({
                        ...override,
                        waccPct: Number(e.target.value) || valuation.waccPct,
                      })
                    }
                    className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-2 py-1.5 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">5Y FCF %</label>
                  <input
                    type="number"
                    step="0.5"
                    value={override.fcfGrowth5yPct ?? valuation.fcfGrowth5yPct}
                    onChange={(e) =>
                      onUpdateOverride({
                        ...override,
                        fcfGrowth5yPct: Number(e.target.value) || valuation.fcfGrowth5yPct,
                      })
                    }
                    className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-2 py-1.5 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Terminal %</label>
                  <input
                    type="number"
                    step="0.2"
                    value={override.terminalGrowthPct ?? valuation.terminalGrowthPct}
                    onChange={(e) =>
                      onUpdateOverride({
                        ...override,
                        terminalGrowthPct: Number(e.target.value) || valuation.terminalGrowthPct,
                      })
                    }
                    className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-2 py-1.5 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">EV/Sales x</label>
                  <input
                    type="number"
                    step="0.2"
                    value={override.targetEvSales ?? valuation.evSalesBand?.targetEvSales ?? 5}
                    onChange={(e) =>
                      onUpdateOverride({
                        ...override,
                        targetEvSales: Number(e.target.value) || valuation.evSalesBand?.targetEvSales,
                      })
                    }
                    className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-2 py-1.5 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
              <div className="pb-4 border-b border-white/[0.08]">
                <h2 className="text-sm font-semibold text-white">Toggleable Valuation Models</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Check or uncheck DCF, EVA, Peter Lynch, and EV/Sales to recalculate Fair Value
                </p>
              </div>

              <div className="divide-y divide-white/[0.08]">
                {valuation.models.map((m) => {
                  const checked = override.enabledModels.includes(m.id);
                  const isOpen = expandedModel === m.id;
                  return (
                    <div key={m.id} className="py-4 first:pt-4 last:pb-0">
                      <div className="flex items-start justify-between gap-4">
                        <label className="flex items-start gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleModel(m.id)}
                            data-testid={`model-checkbox-${m.id}`}
                            className="mt-1 w-4 h-4 accent-[#3B82F6] rounded cursor-pointer"
                          />
                          <div>
                            <div className="text-sm font-semibold text-white">{m.name}</div>
                            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                              {m.summary}
                            </p>
                          </div>
                        </label>

                        <div className="text-right shrink-0">
                          <div className="font-mono-num text-base font-semibold text-white">
                            ${m.fairValue.toFixed(2)}
                          </div>
                          <div
                            className={`font-mono-num text-xs font-medium ${
                              m.upsidePct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                            }`}
                          >
                            {formatSignedPct(m.upsidePct, 1)}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedModel(isOpen ? null : m.id)}
                        className="mt-2 ml-7 inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer"
                      >
                        {isOpen ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                        Formula steps
                      </button>

                      {isOpen && (
                        <div className="mt-3 ml-7 space-y-2 border-l border-white/[0.08] pl-4">
                          {m.steps.map((st) => (
                            <div
                              key={st.label}
                              className="flex items-center justify-between gap-3 text-xs"
                            >
                              <span className="text-slate-400">
                                {st.label}{" "}
                                <span className="font-mono-num text-[11px] text-slate-500">
                                  ({st.expression})
                                </span>
                              </span>
                              <span className="font-mono-num font-medium text-white shrink-0">
                                {st.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* EV/Sales Historical Valuation Band */}
          {valuation.evSalesBand && (
            <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    EV / Sales Historical Valuation Band · {instrument.symbol}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Current {valuation.evSalesBand.currentEvSales.toFixed(2)}x vs. 5Y Band{" "}
                    {valuation.evSalesBand.hist5yLowEvSales.toFixed(2)}x –{" "}
                    {valuation.evSalesBand.hist5yHighEvSales.toFixed(2)}x (Avg{" "}
                    {valuation.evSalesBand.hist5yAvgEvSales.toFixed(2)}x)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    exportEChartContainerAsPng(
                      evSalesBoxRef.current,
                      `Forecaster_${instrument.ticker}_EVSalesBand.png`,
                      `${instrument.symbol} · EV/Sales Valuation Band`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Export PNG
                </button>
              </div>
              <div ref={evSalesBoxRef} data-testid="ev-sales-band-chart" className="h-[240px] w-full">
                <EChartWrapper option={evSalesOption} />
              </div>
            </div>
          )}

          {/* Piotroski, Altman, Beneish Scorecards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {valuation.piotroski && (
              <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">Piotroski F-Score</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      valuation.piotroski.score >= 7
                        ? "bg-[#10B981]/15 text-[#10B981]"
                        : "bg-white/[0.06] text-slate-300"
                    }`}
                  >
                    {valuation.piotroski.verdict} Quality
                  </span>
                </div>
                <div className="mt-3 text-2xl font-semibold tabular-nums text-white">
                  {valuation.piotroski.score} / 9
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  Profitability, leverage &amp; efficiency strength
                </p>
              </div>
            )}

            {valuation.altman && (
              <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">Altman Z-Score</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      valuation.altman.zone === "Safe Zone"
                        ? "bg-[#10B981]/15 text-[#10B981]"
                        : valuation.altman.zone === "Distress Zone"
                        ? "bg-[#F43F5E]/15 text-[#F43F5E]"
                        : "bg-white/[0.06] text-slate-300"
                    }`}
                  >
                    {valuation.altman.zone}
                  </span>
                </div>
                <div className="mt-3 text-2xl font-semibold tabular-nums text-white">
                  {valuation.altman.zScore.toFixed(2)}
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  Solvency &amp; bankruptcy distance (&gt;2.99 safe)
                </p>
              </div>
            )}

            {valuation.beneish && (
              <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">Beneish M-Score</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      valuation.beneish.riskFlag === "Clean"
                        ? "bg-[#10B981]/15 text-[#10B981]"
                        : "bg-[#F43F5E]/15 text-[#F43F5E]"
                    }`}
                  >
                    {valuation.beneish.riskFlag === "Clean" ? "Low Risk" : "Elevated Risk"}
                  </span>
                </div>
                <div className="mt-3 text-2xl font-semibold tabular-nums text-white">
                  {valuation.beneish.mScore.toFixed(2)}
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  Earnings integrity check (&lt;-1.78 clean)
                </p>
              </div>
            )}
          </div>

          {valuation.piotroski && (
            <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
              <button
                type="button"
                onClick={() => setShowPiotroski((v) => !v)}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Piotroski 9-Point Accounting Audit
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Transparent FY26 vs FY25 binary pass/fail signals
                  </p>
                </div>
                {showPiotroski ? (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {showPiotroski && (
                <div className="mt-4 pt-4 border-t border-white/[0.08] overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                        <th className="py-2 pr-4">Criterion</th>
                        <th className="py-2 px-4 text-right">Current</th>
                        <th className="py-2 px-4 text-right">Prior</th>
                        <th className="py-2 pl-4 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {valuation.piotroski.criteria.map((c) => (
                        <tr key={c.code}>
                          <td className="py-2.5 pr-4 text-slate-200">{c.label}</td>
                          <td className="py-2.5 px-4 text-right font-mono-num text-white">
                            {c.currentValue}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono-num text-slate-400">
                            {c.priorValue}
                          </td>
                          <td className="py-2.5 pl-4 text-right">
                            {c.passed ? (
                              <CheckCircle2 className="w-4 h-4 text-[#10B981] inline" />
                            ) : (
                              <XCircle className="w-4 h-4 text-[#F43F5E] inline" />
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ================= SUB-TAB 2: RULE OF 40 ================= */}
      {subTab === "rule40" &&
        (() => {
          const latestR40 = r40Series[r40Series.length - 1];
          const displayR40Score = latestR40?.score ?? fundamentals.latestRuleOf40;
          return (
            <div data-testid="rule-of-40-panel" className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
                  <span className="text-xs font-medium text-slate-400">
                    Rule of 40 Score ({latestR40?.period ?? "Latest"})
                  </span>
                  <div
                    data-testid="rule40-score-value"
                    className={`mt-2 text-2xl font-semibold tabular-nums ${
                      displayR40Score >= 40 ? "text-[#10B981]" : "text-white"
                    }`}
                  >
                    {displayR40Score.toFixed(1)}%
                  </div>
                  <p className="mt-1 text-sm text-slate-400">
                    {displayR40Score >= 40
                      ? "Passes 40% institutional threshold"
                      : "Below 40% growth + FCF benchmark"}
                  </p>
                </div>

                <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
                  <span className="text-xs font-medium text-slate-400">Revenue Growth Component</span>
                  <div className="mt-2 text-2xl font-semibold tabular-nums text-[#3B82F6]">
                    {latestR40?.revenueGrowthPct.toFixed(1)}%
                  </div>
                  <p className="mt-1 text-sm text-slate-400">Top-line expansion contribution</p>
                </div>

                <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
                  <span className="text-xs font-medium text-slate-400">FCF Margin Component</span>
                  <div className="mt-2 text-2xl font-semibold tabular-nums text-[#10B981]">
                    {latestR40?.fcfMarginPct.toFixed(1)}%
                  </div>
                  <p className="mt-1 text-sm text-slate-400">Cash-flow profitability contribution</p>
                </div>
              </div>

              <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Rule of 40 Decomposition · {instrument.symbol}
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Stacked Revenue Growth (%) + Free Cash Flow Margin (%) vs. 40% benchmark line
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="inline-flex items-center rounded-lg bg-[#0B0E14] border border-white/[0.08] p-0.5">
                      <button
                        type="button"
                        onClick={() => setR40Freq("annual")}
                        data-testid="rule40-freq-annual"
                        className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                          r40Freq === "annual" ? "bg-white/10 text-white" : "text-slate-400"
                        }`}
                      >
                        Annual
                      </button>
                      <button
                        type="button"
                        onClick={() => setR40Freq("quarterly")}
                        data-testid="rule40-freq-quarterly"
                        className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                          r40Freq === "quarterly" ? "bg-white/10 text-white" : "text-slate-400"
                        }`}
                      >
                        Quarterly
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        exportEChartContainerAsPng(
                          r40BoxRef.current,
                          `Forecaster_${instrument.ticker}_RuleOf40.png`,
                          `${instrument.symbol} · Rule of 40 (${r40Freq})`
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      PNG
                    </button>
                  </div>
                </div>

                <div ref={r40BoxRef} data-testid="rule40-chart" className="h-[320px] w-full">
                  <EChartWrapper option={r40Option} />
                </div>
              </div>
            </div>
          );
        })()}

      {/* ================= SUB-TAB 3: VALUE GENERATION (SHARE ANALYSIS) ================= */}
      {subTab === "value-gen" && (
        <div data-testid="value-generation-panel" className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
              <span className="text-xs font-medium text-slate-400">Shareholders Yield</span>
              <div
                data-testid="shareholders-yield-val"
                className={`mt-2 text-2xl font-semibold tabular-nums ${
                  vg.shareholdersYieldPct >= 2
                    ? "text-[#10B981]"
                    : vg.shareholdersYieldPct < 0
                    ? "text-[#F43F5E]"
                    : "text-white"
                }`}
              >
                {formatSignedPct(vg.shareholdersYieldPct, 2)}
              </div>
              <p className="mt-1 text-sm text-slate-400">Net Buyback + Dividend Yield</p>
            </div>

            <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
              <span className="text-xs font-medium text-slate-400">Net Buyback Yield</span>
              <div
                className={`mt-2 text-2xl font-semibold tabular-nums ${
                  vg.netBuybackYieldPct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                }`}
              >
                {formatSignedPct(vg.netBuybackYieldPct, 2)}
              </div>
              <p className="mt-1 text-sm text-slate-400">{vg.status}</p>
            </div>

            <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
              <span className="text-xs font-medium text-slate-400">Dividend Yield</span>
              <div className="mt-2 text-2xl font-semibold tabular-nums text-white">
                {vg.dividendYieldPct.toFixed(2)}%
              </div>
              <p className="mt-1 text-sm text-slate-400">Trailing cash payout yield</p>
            </div>

            <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
              <span className="text-xs font-medium text-slate-400">5Y / 10Y Share Count Δ</span>
              <div
                className={`mt-2 text-2xl font-semibold tabular-nums ${
                  vg.shareChange5yPct <= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                }`}
              >
                {formatSignedPct(vg.shareChange5yPct, 1)}
              </div>
              <p className="mt-1 text-sm text-slate-400">
                10Y Δ {formatSignedPct(vg.shareChange10yPct, 1)} · Now {vg.latestSharesM.toLocaleString()}M
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  10-Year Shares Outstanding &amp; Shareholders Yield · {instrument.symbol}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Tracks share buyback shrinkage vs. equity dilution alongside total capital return
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  exportEChartContainerAsPng(
                    valueGenBoxRef.current,
                    `Forecaster_${instrument.ticker}_ValueGeneration.png`,
                    `${instrument.symbol} · Value Generation & Share Analysis`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                Export PNG
              </button>
            </div>

            <div ref={valueGenBoxRef} data-testid="value-generation-chart" className="h-[320px] w-full">
              <EChartWrapper option={valueGenOption} />
            </div>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 4: KPI & SEGMENTS ================= */}
      {subTab === "kpi-segments" && (
        <div data-testid="kpi-segments-panel" className="space-y-6">
          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Operational KPIs &amp; Revenue Breakdown · {instrument.symbol}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Source: {activeKpi.source} · Stacked 5-year revenue evolution &amp; YoY segment growth
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center rounded-lg bg-[#0B0E14] border border-white/[0.08] p-0.5">
                  {(
                    [
                      { id: "segments", label: "Business Segment" },
                      { id: "geographies", label: "Geography" },
                      { id: "products", label: "Product Line" },
                    ] as const
                  ).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setKpiDimension(d.id)}
                      data-testid={`kpi-dim-${d.id}`}
                      className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                        kpiDimension === d.id ? "bg-white/10 text-white" : "text-slate-400"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => kpiFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Import JSON/CSV
                </button>
                <input
                  ref={kpiFileRef}
                  type="file"
                  accept=".json,.csv"
                  onChange={handleKpiUpload}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() =>
                    exportEChartContainerAsPng(
                      kpiBoxRef.current,
                      `Forecaster_${instrument.ticker}_KPI_${kpiDimension}.png`,
                      `${instrument.symbol} · KPI Breakdown (${kpiDimension})`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  PNG
                </button>
              </div>
            </div>

            {kpiNotice && <p className="text-xs text-[#10B981]">{kpiNotice}</p>}

            <div ref={kpiBoxRef} data-testid="kpi-segments-chart" className="h-[310px] w-full">
              <EChartWrapper option={kpiOption} />
            </div>

            <div className="pt-4 border-t border-white/[0.08] overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                    <th className="py-2 pr-4">Line Item</th>
                    <th className="py-2 px-4 text-right">FY26 Revenue</th>
                    <th className="py-2 px-4 text-right">Revenue Share</th>
                    <th className="py-2 pl-4 text-right">YoY Growth</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {activeSlices.map((sl, i) => (
                    <tr key={sl.name} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 pr-4 flex items-center gap-2 text-slate-200">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: SLICE_COLORS[i % SLICE_COLORS.length] }}
                        />
                        {sl.name}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-num text-white">
                        ${sl.revenueM.toLocaleString()}M
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-num text-slate-300">
                        {sl.sharePct.toFixed(1)}%
                      </td>
                      <td
                        className={`py-2.5 pl-4 text-right font-mono-num font-semibold ${
                          sl.yoyGrowthPct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                        }`}
                      >
                        {formatSignedPct(sl.yoyGrowthPct, 1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 5: QUALITATIVE SCOREBOARD ================= */}
      {subTab === "qualitative" && (
        <div data-testid="qualitative-scoreboard-panel" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Qualitative Moat Scoreboard · {instrument.ticker}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Editable 1–10 intangible moat ratings · Auto-saved to SQLite
                </p>
              </div>
              <div className="text-right">
                <div
                  data-testid="qualitative-avg-score"
                  className="font-mono-num text-2xl font-semibold text-[#10B981]"
                >
                  {averageQualitativeScore(qualScores).toFixed(1)}
                  <span className="text-xs text-slate-500">/10</span>
                </div>
                {qualSavedMsg && <span className="text-[11px] text-[#10B981]">Saved</span>}
              </div>
            </div>

            <div className="space-y-4">
              {(
                [
                  { key: "brandPower", label: "Brand Power" },
                  { key: "pricingPower", label: "Pricing Power" },
                  { key: "competitiveMoat", label: "Competitive Moat" },
                  { key: "managementQuality", label: "Management Quality" },
                  { key: "switchingCosts", label: "Switching Costs / Network Effects" },
                ] as const
              ).map((pillar) => (
                <div key={pillar.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">{pillar.label}</span>
                    <span className="font-mono-num font-semibold text-white">
                      {qualScores[pillar.key].toFixed(1)} / 10
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={0.5}
                    value={qualScores[pillar.key]}
                    data-testid={`qual-slider-${pillar.key}`}
                    onChange={(e) =>
                      handleSaveQualScore({
                        ...qualScores,
                        [pillar.key]: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#3B82F6] cursor-pointer"
                  />
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-white/[0.08]">
              <label className="block text-xs text-slate-400 mb-1.5">Qualitative Moat Notes</label>
              <textarea
                rows={3}
                value={qualScores.notes ?? ""}
                onChange={(e) =>
                  handleSaveQualScore({
                    ...qualScores,
                    notes: e.target.value,
                  })
                }
                placeholder="Document intangible advantages or moat erosion risks..."
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] p-2.5 text-xs text-slate-200 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">Side-by-Side Peer Comparison</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Comparing {instrument.ticker} intangible strengths against institutional peers
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  exportEChartContainerAsPng(
                    qualBoxRef.current,
                    `Forecaster_${instrument.ticker}_QualitativePeers.png`,
                    `${instrument.symbol} · Qualitative Scoreboard vs Peers`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                PNG
              </button>
            </div>

            <div ref={qualBoxRef} data-testid="qualitative-peer-chart" className="h-[260px] w-full">
              <EChartWrapper option={qualOption} />
            </div>

            <div className="pt-3 border-t border-white/[0.08] overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] text-slate-400">
                    <th className="py-2 pr-3">Company</th>
                    <th className="py-2 px-2 text-right">Brand</th>
                    <th className="py-2 px-2 text-right">Pricing</th>
                    <th className="py-2 px-2 text-right">Moat</th>
                    <th className="py-2 px-2 text-right">Mgmt</th>
                    <th className="py-2 px-2 text-right">Switching</th>
                    <th className="py-2 pl-3 text-right">Avg</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] font-mono-num">
                  <tr className="bg-[#3B82F6]/10">
                    <td className="py-2.5 pr-3 font-sans font-semibold text-white">
                      {instrument.ticker} (You)
                    </td>
                    <td className="py-2.5 px-2 text-right text-white">{qualScores.brandPower.toFixed(1)}</td>
                    <td className="py-2.5 px-2 text-right text-white">{qualScores.pricingPower.toFixed(1)}</td>
                    <td className="py-2.5 px-2 text-right text-white">{qualScores.competitiveMoat.toFixed(1)}</td>
                    <td className="py-2.5 px-2 text-right text-white">{qualScores.managementQuality.toFixed(1)}</td>
                    <td className="py-2.5 px-2 text-right text-white">{qualScores.switchingCosts.toFixed(1)}</td>
                    <td className="py-2.5 pl-3 text-right font-semibold text-[#10B981]">
                      {averageQualitativeScore(qualScores).toFixed(1)}
                    </td>
                  </tr>
                  {fundamentals.qualitativePeers.map((peer) => (
                    <tr key={peer.symbol}>
                      <td className="py-2.5 pr-3 font-sans text-slate-300">{peer.ticker}</td>
                      <td className="py-2.5 px-2 text-right text-slate-300">{peer.scores.brandPower.toFixed(1)}</td>
                      <td className="py-2.5 px-2 text-right text-slate-300">{peer.scores.pricingPower.toFixed(1)}</td>
                      <td className="py-2.5 px-2 text-right text-slate-300">{peer.scores.competitiveMoat.toFixed(1)}</td>
                      <td className="py-2.5 px-2 text-right text-slate-300">{peer.scores.managementQuality.toFixed(1)}</td>
                      <td className="py-2.5 px-2 text-right text-slate-300">{peer.scores.switchingCosts.toFixed(1)}</td>
                      <td className="py-2.5 pl-3 text-right font-semibold text-white">
                        {peer.averageScore.toFixed(1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 6: RATIOS & RAW DATA ================= */}
      {subTab === "ratios" && (
        <div data-testid="ratios-raw-panel" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-white">Key Financial Ratios</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Includes EV/Sales, P/E, Shareholders Yield, profitability, liquidity, and leverage
                  </p>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={ratioSearch}
                    onChange={(e) => setRatioSearch(e.target.value)}
                    placeholder="Filter ratios..."
                    className="rounded-lg bg-[#0B0E14] border border-white/[0.08] pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(["All", "Valuation", "Profitability", "Liquidity", "Leverage"] as const).map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setRatioCat(cat)}
                      className={`rounded-full px-3 py-1 text-xs font-medium cursor-pointer transition ${
                        ratioCat === cat
                          ? "bg-[#3B82F6] text-white"
                          : "bg-white/[0.05] text-slate-400 hover:text-white"
                      }`}
                    >
                      {cat}
                    </button>
                  )
                )}
              </div>

              <div className="overflow-x-auto max-h-[420px] overflow-y-auto terminal-scroll">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                      <th className="py-2 pr-3">Ratio</th>
                      <th className="py-2 px-3">Group</th>
                      <th className="py-2 px-3 text-right">Value</th>
                      <th className="py-2 pl-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {filteredRatios.map((r) => (
                      <tr key={r.id} className="hover:bg-white/[0.02]">
                        <td className="py-2.5 pr-3 text-slate-200">{r.name}</td>
                        <td className="py-2.5 px-3 text-xs text-slate-500">{r.category}</td>
                        <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-white">
                          {r.valueDisplay}
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              r.status === "Strong"
                                ? "bg-[#10B981]/15 text-[#10B981]"
                                : r.status === "Watch"
                                ? "bg-[#F43F5E]/15 text-[#F43F5E]"
                                : "bg-white/[0.06] text-slate-300"
                            }`}
                          >
                            {r.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
              <div>
                <h2 className="text-sm font-semibold text-white">Raw Financial Metrics &amp; CAGRs</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Click any line item to inspect 1Y, 5Y, and 10Y compound growth
                </p>
              </div>

              <div className="space-y-1.5">
                {fundamentals.rawMetrics.map((m) => {
                  const selected = m.id === activeMetric.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedMetricId(m.id)}
                      className={`w-full rounded-lg px-3.5 py-2.5 flex items-center justify-between text-left transition cursor-pointer ${
                        selected
                          ? "bg-[#3B82F6]/15 border border-[#3B82F6]/40"
                          : "bg-[#0B0E14] border border-white/[0.06] hover:border-white/15"
                      }`}
                    >
                      <div>
                        <div className="text-xs font-semibold text-white">{m.name}</div>
                        <div className="text-[11px] font-mono-num text-slate-400 mt-0.5">
                          1Y {formatSignedPct(m.cagr1yPct, 1)} · 5Y {formatSignedPct(m.cagr5yPct, 1)} · 10Y{" "}
                          {formatSignedPct(m.cagr10yPct, 1)}
                        </div>
                      </div>
                      <div className="font-mono-num text-sm font-semibold text-white shrink-0">
                        {m.unit === "$M"
                          ? `$${m.latestValue.toLocaleString()}M`
                          : `$${m.latestValue.toFixed(2)}`}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-white/[0.08]">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-medium text-white">{activeMetric.name} (5Y Trend)</span>
                  <span className="font-mono-num text-[#10B981]">
                    10Y CAGR {formatSignedPct(activeMetric.cagr10yPct, 1)}
                  </span>
                </div>
                <div className="h-[180px] w-full">
                  <EChartWrapper option={metricChartOption} />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 7: RAW STATEMENTS ================= */}
      {subTab === "statements" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
            <h2 className="text-sm font-semibold text-white">
              Raw Financial Statements · {instrument.symbol}
            </h2>
            <TradingViewEmbedWidget
              height={540}
              scriptUrl="https://s3.tradingview.com/external-embedding/embed-widget-financials.js"
              config={{
                isTransparent: true,
                displayMode: "regular",
                width: "100%",
                height: 540,
                colorTheme: "dark",
                symbol: instrument.symbol,
                locale: "en",
              }}
            />
          </div>
          <div className="lg:col-span-4 rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
            <h2 className="text-sm font-semibold text-white">Technical Gauge</h2>
            <TradingViewEmbedWidget
              height={540}
              scriptUrl="https://s3.tradingview.com/external-embedding/embed-widget-technical-analysis.js"
              config={{
                interval: "1D",
                width: "100%",
                isTransparent: true,
                height: 540,
                symbol: instrument.symbol,
                showIntervalTabs: true,
                displayMode: "single",
                locale: "en",
                colorTheme: "dark",
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
