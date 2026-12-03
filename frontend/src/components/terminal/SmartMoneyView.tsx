"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { EChartsOption } from "echarts";
import {
  Camera,
  ExternalLink,
  Newspaper,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  CotPositioningChart,
  type CotChartViewMode,
  type CotGroupMode,
} from "@/components/charts/CotPositioningChart";
import { EChartWrapper } from "@/components/charts/EChartWrapper";
import { PresetToolbar } from "@/components/terminal/PresetToolbar";
import {
  DEFAULT_SETTINGS,
  localDb,
  type AppSettings,
  type CuratedInsiderEntry,
} from "@/lib/db";
import { exportEChartContainerAsPng } from "@/lib/exportChart";
import type { MarketInstrument } from "@/lib/markets";
import {
  COT_CONTRACTS,
  computeCotGapSeries,
  fetchLiveCftcCot,
  getDisaggregatedLabels,
  getLocalCotSeries,
  parseCotCsv,
  type CotSeries,
  type CotTraderGroupId,
} from "@/lib/quant/cot";
import {
  analyzeNewsWithLocalAi,
  getAssetNews,
  type AssetNewsItem,
} from "@/lib/quant/news";
import {
  ALL_SMART_MONEY_TRADES,
  computeIndexInsiderSentiment,
  getInsiderPriceTimeline,
} from "@/lib/quant/smartMoney";
import { formatCompactUsd, formatNumber, formatSignedPct } from "@/lib/utils";

interface SmartMoneyViewProps {
  activeInstrument?: MarketInstrument;
  settings?: AppSettings;
  onJumpToSymbol?: (symbol: string) => void;
}

type InsiderFilterMode = "all" | "cluster3" | "largest" | "curated";

export function SmartMoneyView({
  activeInstrument,
  settings = DEFAULT_SETTINGS,
  onJumpToSymbol,
}: SmartMoneyViewProps) {
  const [subTab, setSubTab] = useState<"flows" | "news">("flows");
  const initialContract = activeInstrument?.cotCode || "GC1!";
  const [cotCode, setCotCode] = useState(initialContract);
  const [cotView, setCotView] = useState<CotChartViewMode>("net");
  const [groupMode, setGroupMode] = useState<CotGroupMode>("legacy");
  const [gapGroupA, setGapGroupA] = useState<CotTraderGroupId>("commercial_net");
  const [gapGroupB, setGapGroupB] = useState<CotTraderGroupId>("large_spec_net");

  const [cotSeries, setCotSeries] = useState<CotSeries>(() => getLocalCotSeries(initialContract));
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [insiderMode, setInsiderMode] = useState<InsiderFilterMode>("all");
  const [sourceFilter, setSourceFilter] = useState<"ALL" | "SEC_FORM_4" | "US_CONGRESS">("ALL");
  const [sideFilter, setSideFilter] = useState<"ALL" | "BUY" | "SELL">("ALL");
  const [onlyActiveSymbol, setOnlyActiveSymbol] = useState(false);
  const csvRef = useRef<HTMLInputElement | null>(null);
  const cotChartBoxRef = useRef<HTMLDivElement | null>(null);
  const insiderTimelineBoxRef = useRef<HTMLDivElement | null>(null);

  // Curated Notable Insiders (SQLite persisted)
  const [curatedInsiders, setCuratedInsiders] = useState<CuratedInsiderEntry[]>([]);
  const [newInsiderName, setNewInsiderName] = useState("");
  const [newInsiderRole, setNewInsiderRole] = useState("");
  const [newInsiderSymbols, setNewInsiderSymbols] = useState("");

  // News & AI Impact state
  const newsSymbol = activeInstrument?.symbol || "NASDAQ:AAPL";
  const [newsItems, setNewsItems] = useState<AssetNewsItem[]>(() => getAssetNews(newsSymbol));
  const [analyzingNews, setAnalyzingNews] = useState(false);

  useEffect(() => {
    setNewsItems(getAssetNews(newsSymbol));
  }, [newsSymbol]);

  useEffect(() => {
    let cancelled = false;
    localDb.getCuratedInsiders().then((rows) => {
      if (!cancelled) setCuratedInsiders(rows);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (activeInstrument?.cotCode) {
      setCotCode(activeInstrument.cotCode);
    }
  }, [activeInstrument?.cotCode]);

  useEffect(() => {
    let cancelled = false;
    localDb.getKv<CotSeries | null>(`cot_cache_${cotCode}`, null).then((cached) => {
      if (!cancelled) setCotSeries(cached ?? getLocalCotSeries(cotCode));
    });
    return () => {
      cancelled = true;
    };
  }, [cotCode]);

  const extremeAlerts = useMemo(() => {
    return COT_CONTRACTS.map((c) => getLocalCotSeries(c.code)).filter(
      (s) => s.signal !== "Neutral"
    );
  }, []);

  const indexSentiments = useMemo(() => computeIndexInsiderSentiment(), []);

  const timelineSymbol = activeInstrument?.isEquity ? activeInstrument.symbol : "NASDAQ:AAPL";
  const insiderTimeline = useMemo(
    () => getInsiderPriceTimeline(timelineSymbol),
    [timelineSymbol]
  );

  const insiderTimelineOption: EChartsOption = useMemo(() => {
    const buyPts = insiderTimeline
      .map((pt, idx) =>
        pt.marker?.type === "BUY"
          ? {
              name: pt.marker.personName,
              coord: [idx, pt.price],
              value: "B",
              itemStyle: { color: "#10B981" },
            }
          : null
      )
      .filter((x): x is NonNullable<typeof x> => x !== null);
    const sellPts = insiderTimeline
      .map((pt, idx) =>
        pt.marker?.type === "SELL"
          ? {
              name: pt.marker.personName,
              coord: [idx, pt.price],
              value: "S",
              itemStyle: { color: "#F43F5E" },
            }
          : null
      )
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return {
      animation: false,
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#0B0E14",
        borderColor: "rgba(255,255,255,0.12)",
        textStyle: { color: "#E2E8F0", fontSize: 12 },
      },
      grid: { left: 50, right: 18, top: 24, bottom: 26 },
      xAxis: {
        type: "category",
        data: insiderTimeline.map((p) => p.date),
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.1)" } },
        axisLabel: { color: "#94A3B8", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        scale: true,
        axisLabel: { color: "#94A3B8", fontSize: 11, formatter: "${value}" },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
      },
      series: [
        {
          name: `${timelineSymbol} Price`,
          type: "line",
          showSymbol: false,
          itemStyle: { color: "#3B82F6" },
          lineStyle: { color: "#3B82F6", width: 2 },
          areaStyle: { color: "rgba(59, 130, 246, 0.08)" },
          data: insiderTimeline.map((p) => p.price),
          markPoint: {
            symbolSize: 30,
            label: { color: "#0B0E14", fontWeight: 700, fontSize: 11 },
            data: [...buyPts, ...sellPts],
          },
        },
      ],
    };
  }, [insiderTimeline, timelineSymbol]);

  const curatedNamesSet = useMemo(
    () => new Set(curatedInsiders.map((c) => c.personName.toLowerCase())),
    [curatedInsiders]
  );

  const filteredTrades = useMemo(() => {
    let list = ALL_SMART_MONEY_TRADES.filter((tr) => {
      if (onlyActiveSymbol && activeInstrument && tr.symbol !== activeInstrument.symbol) {
        return false;
      }
      if (sourceFilter !== "ALL" && tr.source !== sourceFilter) return false;
      if (sideFilter !== "ALL" && tr.transactionType !== sideFilter) return false;
      if (insiderMode === "cluster3") {
        if (!tr.isCluster || tr.clusterSize < 3 || tr.transactionType !== "BUY") return false;
      } else if (insiderMode === "curated") {
        if (!curatedNamesSet.has(tr.personName.toLowerCase())) return false;
      }
      return true;
    });

    if (insiderMode === "largest") {
      list = [...list].sort((a, b) => b.valueUsd - a.valueUsd).slice(0, 10);
    }
    return list;
  }, [onlyActiveSymbol, activeInstrument, sourceFilter, sideFilter, insiderMode, curatedNamesSet]);

  const handleRefreshCftc = async () => {
    setRefreshing(true);
    setNotice(null);
    try {
      const live = await fetchLiveCftcCot(cotCode);
      setCotSeries(live);
      await localDb.setKv(`cot_cache_${cotCode}`, live);
      setNotice("Synced live from CFTC.gov and saved to local SQLite.");
    } catch {
      setNotice("Using local embedded COT series (or import a CFTC CSV file).");
    } finally {
      setRefreshing(false);
    }
  };

  const handleCotCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = parseCotCsv(cotCode, await file.text());
      setCotSeries(parsed);
      await localDb.setKv(`cot_cache_${cotCode}`, parsed);
      setNotice("Imported local COT CSV and cached to SQLite.");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "CSV parse error.");
    }
    e.target.value = "";
  };

  const handleRunAiNews = async () => {
    setAnalyzingNews(true);
    try {
      const updated = await Promise.all(
        newsItems.map((item) => analyzeNewsWithLocalAi(item, settings))
      );
      setNewsItems(updated);
    } finally {
      setAnalyzingNews(false);
    }
  };

  const handleAddCurated = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInsiderName.trim()) return;
    const next = await localDb.saveCuratedInsider(
      newInsiderName.trim(),
      newInsiderRole.trim() || "Notable Insider",
      newInsiderSymbols.trim().toUpperCase() || "NASDAQ:AAPL"
    );
    setCuratedInsiders(next);
    setNewInsiderName("");
    setNewInsiderRole("");
    setNewInsiderSymbols("");
  };

  const handleDeleteCurated = async (id: string) => {
    const next = await localDb.deleteCuratedInsider(id);
    setCuratedInsiders(next);
  };

  const latest = cotSeries.points[cotSeries.points.length - 1];
  const disaggLabels = getDisaggregatedLabels(cotSeries.reportFamily);
  const latestGap = useMemo(() => {
    const g = computeCotGapSeries(cotSeries.points, gapGroupA, gapGroupB);
    return g[g.length - 1];
  }, [cotSeries.points, gapGroupA, gapGroupB]);

  return (
    <div className="space-y-6">
      {/* Segmented Sub-Tab */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center rounded-lg bg-[#12161F] border border-white/[0.08] p-0.5">
          <button
            type="button"
            onClick={() => setSubTab("flows")}
            data-testid="smart-subtab-flows"
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition ${
              subTab === "flows" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            COT &amp; Insiders
          </button>
          <button
            type="button"
            onClick={() => setSubTab("news")}
            data-testid="smart-subtab-news"
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition ${
              subTab === "news" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            <Newspaper className="w-3.5 h-3.5" />
            News &amp; AI Impact
          </button>
        </div>

        {subTab === "news" && (
          <button
            type="button"
            disabled={analyzingNews}
            onClick={handleRunAiNews}
            data-testid="news-reanalyze-btn"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
          >
            <Sparkles className={`w-3.5 h-3.5 ${analyzingNews ? "animate-spin" : ""}`} />
            {analyzingNews ? "Scoring..." : "Refresh AI Impact"}
          </button>
        )}
      </div>

      {subTab === "news" ? (
        <div data-testid="news-ai-impact-panel" className="space-y-4">
          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-1">
            <h2 className="text-sm font-semibold text-white">
              Grounded News &amp; AI Price Impact · {newsSymbol}
            </h2>
            <p className="text-xs text-slate-400">
              Headlines paired with 2-line price-impact summaries grounded strictly in retrieved
              article text ({settings.aiProvider === "local" ? "Local Offline Grounding" : settings.aiProvider}).
            </p>
          </div>

          <div className="space-y-4">
            {newsItems.map((item) => (
              <article
                key={item.id}
                data-testid="news-impact-card"
                className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span className="font-medium text-slate-300">{item.source}</span>
                      <span>·</span>
                      <span className="font-mono-num">{item.publishedAt}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-white leading-snug">
                      {item.headline}
                    </h3>
                  </div>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold shrink-0 ${
                      item.impact === "Bullish"
                        ? "bg-[#10B981]/15 text-[#10B981]"
                        : item.impact === "Bearish"
                        ? "bg-[#F43F5E]/15 text-[#F43F5E]"
                        : "bg-white/[0.06] text-slate-300"
                    }`}
                  >
                    {item.impact} Impact
                  </span>
                </div>

                <p className="text-xs text-slate-400 leading-relaxed">{item.snippet}</p>

                <div className="rounded-lg bg-[#0B0E14] border border-white/[0.06] p-3.5 space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1 text-[#3B82F6] font-medium">
                      <Sparkles className="w-3 h-3" />
                      AI Price Impact Summary
                    </span>
                    <span>{item.engineLabel}</span>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">{item.aiSummary}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Saved COT Presets Toolbar */}
          <PresetToolbar
            tool="cot"
            currentConfig={{
              cotCode,
              cotView,
              groupMode,
              gapGroupA,
              gapGroupB,
            }}
            onApplyConfig={(cfg) => {
              if (typeof cfg.cotCode === "string") setCotCode(cfg.cotCode);
              if (
                cfg.cotView === "net" ||
                cfg.cotView === "pct_oi" ||
                cfg.cotView === "percentile" ||
                cfg.cotView === "gap"
              ) {
                setCotView(cfg.cotView);
              }
              if (cfg.groupMode === "legacy" || cfg.groupMode === "disaggregated") {
                setGroupMode(cfg.groupMode);
              }
              if (typeof cfg.gapGroupA === "string") setGapGroupA(cfg.gapGroupA as CotTraderGroupId);
              if (typeof cfg.gapGroupB === "string") setGapGroupB(cfg.gapGroupB as CotTraderGroupId);
            }}
          />

          {/* 52-Week Extreme COT Alert Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {extremeAlerts.slice(0, 4).map((alert) => {
              const bullish = alert.signal === "Bullish Extreme";
              return (
                <button
                  key={alert.code}
                  type="button"
                  onClick={() => setCotCode(alert.code)}
                  className={`rounded-xl bg-[#12161F] border p-4 text-left transition cursor-pointer ${
                    cotCode === alert.code
                      ? "border-[#3B82F6]/60"
                      : "border-white/[0.08] hover:border-white/20"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-xs font-semibold text-white">
                      {alert.code}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        bullish
                          ? "bg-[#10B981]/15 text-[#10B981]"
                          : "bg-[#F43F5E]/15 text-[#F43F5E]"
                      }`}
                    >
                      {alert.signal}
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs text-slate-400 truncate">{alert.name}</div>
                  <div className="mt-1 font-mono-num text-[11px] text-slate-300">
                    Comm {alert.commercialPercentile52w.toFixed(0)}th · Spec{" "}
                    {alert.largeSpecPercentile52w.toFixed(0)}th
                  </div>
                </button>
              );
            })}
          </div>

          {/* CFTC COT Positioning + Synthetic Crosses + Disaggregated + Gap Index */}
          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-white">
                    CFTC Commitment of Traders · {cotSeries.name}
                  </h2>
                  {cotSeries.isSynthetic && (
                    <span className="rounded-full bg-[#3B82F6]/15 text-[#3B82F6] px-2 py-0.5 text-[10px] font-medium">
                      Synthetic FX Cross
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">{cotSeries.source}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={cotCode}
                  onChange={(e) => setCotCode(e.target.value)}
                  aria-label="COT Contract"
                  data-testid="cot-contract-select"
                  className="rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-1.5 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
                >
                  {COT_CONTRACTS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>

                {/* Legacy vs Disaggregated */}
                <div className="inline-flex items-center rounded-lg bg-[#0B0E14] border border-white/[0.08] p-0.5">
                  <button
                    type="button"
                    onClick={() => setGroupMode("legacy")}
                    data-testid="cot-group-legacy"
                    className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                      groupMode === "legacy" ? "bg-white/10 text-white" : "text-slate-400"
                    }`}
                  >
                    Legacy
                  </button>
                  <button
                    type="button"
                    onClick={() => setGroupMode("disaggregated")}
                    data-testid="cot-group-disaggregated"
                    className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                      groupMode === "disaggregated" ? "bg-white/10 text-white" : "text-slate-400"
                    }`}
                  >
                    Disaggregated
                  </button>
                </div>

                {/* Net | % OI | 52W % | Gap Index */}
                <div className="inline-flex items-center rounded-lg bg-[#0B0E14] border border-white/[0.08] p-0.5">
                  {(
                    [
                      { id: "net", label: "Net" },
                      { id: "pct_oi", label: "% OI" },
                      { id: "percentile", label: "52W %" },
                      { id: "gap", label: "Gap Index" },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setCotView(m.id)}
                      data-testid={`cot-view-${m.id}`}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                        cotView === m.id ? "bg-white/10 text-white" : "text-slate-400"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={refreshing}
                  onClick={handleRefreshCftc}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
                  Refresh
                </button>

                <button
                  type="button"
                  onClick={() => csvRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-2.5 py-1.5 text-xs text-slate-300 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  CSV
                </button>
                <input ref={csvRef} type="file" accept=".csv" onChange={handleCotCsv} className="hidden" />

                <button
                  type="button"
                  onClick={() =>
                    exportEChartContainerAsPng(
                      cotChartBoxRef.current,
                      `Forecaster_${cotSeries.code.replace(/[^a-zA-Z0-9]/g, "_")}_COT_${cotView}.png`,
                      `COT · ${cotSeries.name} (${cotView})`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-2.5 py-1.5 text-xs text-slate-300 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  PNG
                </button>
              </div>
            </div>

            {/* Gap Index Group Selectors */}
            {cotView === "gap" && (
              <div
                data-testid="cot-gap-controls"
                className="flex flex-wrap items-center gap-3 rounded-lg bg-[#0B0E14] border border-white/[0.08] px-4 py-2.5 text-xs"
              >
                <span className="text-slate-400 font-medium">Divergence Spread:</span>
                <select
                  value={gapGroupA}
                  onChange={(e) => setGapGroupA(e.target.value as CotTraderGroupId)}
                  className="rounded-md bg-[#12161F] border border-white/[0.08] px-2.5 py-1 text-white"
                >
                  <option value="commercial_net">Commercial Hedgers</option>
                  <option value="large_spec_net">Large Speculators</option>
                  <option value="small_trader_net">Small Traders</option>
                  <option value="disagg_primary_net">{disaggLabels.primary}</option>
                  <option value="disagg_spec_net">{disaggLabels.spec}</option>
                  <option value="disagg_dealer_net">{disaggLabels.dealer}</option>
                </select>
                <span className="text-slate-500">minus</span>
                <select
                  value={gapGroupB}
                  onChange={(e) => setGapGroupB(e.target.value as CotTraderGroupId)}
                  className="rounded-md bg-[#12161F] border border-white/[0.08] px-2.5 py-1 text-white"
                >
                  <option value="large_spec_net">Large Speculators</option>
                  <option value="commercial_net">Commercial Hedgers</option>
                  <option value="small_trader_net">Small Traders</option>
                  <option value="disagg_spec_net">{disaggLabels.spec}</option>
                  <option value="disagg_primary_net">{disaggLabels.primary}</option>
                  <option value="disagg_dealer_net">{disaggLabels.dealer}</option>
                </select>
                {latestGap && (
                  <span className="ml-auto font-mono-num text-amber-400 font-semibold">
                    Latest Gap Index: {latestGap.gapIndex52w.toFixed(1)} / 100 (
                    {formatNumber(latestGap.gapContracts)})
                  </span>
                )}
              </div>
            )}

            {notice && <p className="text-xs text-slate-400">{notice}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pb-3 border-b border-white/[0.08]">
              <div>
                <div className="text-xs text-slate-400">
                  {groupMode === "disaggregated" ? `${disaggLabels.primary} Net` : "Commercial Hedgers Net"}
                </div>
                <div className="mt-1 text-xl font-semibold tabular-nums text-white">
                  {formatNumber(
                    groupMode === "disaggregated" ? latest?.disagg_primary_net : latest?.commercial_net
                  )}
                </div>
                <div className="text-xs text-[#10B981]">
                  {groupMode === "disaggregated"
                    ? `${latest?.disagg_primary_pct_oi.toFixed(1)}% OI · ${latest?.disagg_primary_percentile_52w.toFixed(0)}th pct`
                    : `${latest?.commercial_pct_oi.toFixed(1)}% OI · ${cotSeries.commercialPercentile52w.toFixed(0)}th pct`}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">
                  {groupMode === "disaggregated" ? `${disaggLabels.spec} Net` : "Large Speculators Net"}
                </div>
                <div className="mt-1 text-xl font-semibold tabular-nums text-white">
                  {formatNumber(
                    groupMode === "disaggregated" ? latest?.disagg_spec_net : latest?.large_spec_net
                  )}
                </div>
                <div className="text-xs text-slate-400">
                  {groupMode === "disaggregated"
                    ? `${latest?.disagg_spec_pct_oi.toFixed(1)}% OI · ${latest?.disagg_spec_percentile_52w.toFixed(0)}th pct`
                    : `${latest?.large_spec_pct_oi.toFixed(1)}% OI · ${cotSeries.largeSpecPercentile52w.toFixed(0)}th pct`}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">
                  {groupMode === "disaggregated" ? `${disaggLabels.dealer} Net` : "Small Traders Net"}
                </div>
                <div className="mt-1 text-xl font-semibold tabular-nums text-white">
                  {formatNumber(
                    groupMode === "disaggregated" ? latest?.disagg_dealer_net : latest?.small_trader_net
                  )}
                </div>
                <div className="text-xs text-slate-400">
                  OI {formatNumber(latest?.open_interest)} · {cotSeries.signal}
                </div>
              </div>
            </div>

            <div ref={cotChartBoxRef}>
              <CotPositioningChart
                points={cotSeries.points}
                contractName={cotSeries.name}
                reportFamily={cotSeries.reportFamily}
                viewMode={cotView}
                groupMode={groupMode}
                gapGroupA={gapGroupA}
                gapGroupB={gapGroupB}
              />
            </div>
          </div>

          {/* Insider Price Timeline Overlay + Index-Level Aggregate Insider Sentiment */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Insider Buy / Sell Price Timeline · {timelineSymbol}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Open-market Buy (B) and Sell (S) disclosures aligned to the stock&apos;s price trajectory
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    exportEChartContainerAsPng(
                      insiderTimelineBoxRef.current,
                      `Forecaster_${timelineSymbol.replace(/:/g, "_")}_InsiderTimeline.png`,
                      `${timelineSymbol} · Insider Buy/Sell Timeline`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-2.5 py-1.5 text-xs text-slate-300 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  PNG
                </button>
              </div>
              <div
                ref={insiderTimelineBoxRef}
                data-testid="insider-timeline-chart"
                className="h-[230px] w-full"
              >
                <EChartWrapper option={insiderTimelineOption} />
              </div>
            </div>

            <div
              data-testid="index-insider-sentiment"
              className="lg:col-span-5 rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4"
            >
              <div>
                <h2 className="text-sm font-semibold text-white">Index Aggregate Insider Sentiment</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Net insider buying vs. selling aggregated across major benchmarks
                </p>
              </div>

              <div className="divide-y divide-white/[0.06]">
                {indexSentiments.map((idx) => (
                  <div
                    key={idx.indexName}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-white">
                        {idx.indexName}{" "}
                        <span className="text-slate-500 font-normal">({idx.region})</span>
                      </div>
                      <div className="font-mono-num text-[11px] text-slate-400 mt-0.5">
                        {idx.buyCount} Buys ({formatCompactUsd(idx.buyVolumeUsd)}) · {idx.sellCount} Sells (
                        {formatCompactUsd(idx.sellVolumeUsd)})
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          idx.sentiment === "Bullish Accumulation"
                            ? "bg-[#10B981]/15 text-[#10B981]"
                            : idx.sentiment === "Net Distribution"
                            ? "bg-[#F43F5E]/15 text-[#F43F5E]"
                            : "bg-white/[0.06] text-slate-300"
                        }`}
                      >
                        {idx.buySellRatio.toFixed(1)}x B/S
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* SEC Form 4 Insiders & US Congress Disclosures + Filter Modes */}
          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  SEC Form 4 Insiders &amp; US Congress Disclosures
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Filter by 3+ Insider Cluster Buys, Largest Open-Market Trades, or Curated Notable Insiders
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: "all", label: "All Trades" },
                    { id: "cluster3", label: "3+ Cluster Buys" },
                    { id: "largest", label: "Largest Trades" },
                    { id: "curated", label: `Curated Insiders (${curatedInsiders.length})` },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setInsiderMode(m.id)}
                    data-testid={`insider-mode-${m.id}`}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium cursor-pointer transition ${
                      insiderMode === m.id
                        ? "bg-[#3B82F6] text-white"
                        : "bg-[#0B0E14] border border-white/[0.08] text-slate-300 hover:text-white"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Secondary filters */}
            <div className="flex flex-wrap items-center gap-3 text-xs">
              {activeInstrument && (
                <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyActiveSymbol}
                    onChange={(e) => setOnlyActiveSymbol(e.target.checked)}
                    className="accent-[#3B82F6]"
                  />
                  Only {activeInstrument.ticker}
                </label>
              )}

              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value as typeof sourceFilter)}
                aria-label="Filter disclosure source"
                className="rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-1.5 text-white"
              >
                <option value="ALL">All Sources</option>
                <option value="SEC_FORM_4">SEC Form 4</option>
                <option value="US_CONGRESS">US Congress</option>
              </select>

              <select
                value={sideFilter}
                onChange={(e) => setSideFilter(e.target.value as typeof sideFilter)}
                aria-label="Filter side"
                className="rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-1.5 text-white"
              >
                <option value="ALL">Buys &amp; Sells</option>
                <option value="BUY">Buys Only</option>
                <option value="SELL">Sells Only</option>
              </select>
            </div>

            {/* Editable Curated Notable Insiders Manager (when Curated mode active) */}
            {insiderMode === "curated" && (
              <div
                data-testid="curated-insiders-manager"
                className="rounded-lg bg-[#0B0E14] border border-white/[0.08] p-4 space-y-3"
              >
                <div className="flex flex-wrap gap-2">
                  {curatedInsiders.map((ci) => (
                    <span
                      key={ci.id}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#12161F] border border-white/[0.08] px-3 py-1 text-xs text-slate-200"
                    >
                      <span className="font-medium text-white">{ci.personName}</span>
                      <span className="text-slate-500">· {ci.focusSymbols}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteCurated(ci.id)}
                        aria-label={`Remove ${ci.personName}`}
                        className="text-slate-500 hover:text-[#F43F5E] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>

                <form onSubmit={handleAddCurated} className="flex flex-wrap items-center gap-2 text-xs">
                  <input
                    type="text"
                    value={newInsiderName}
                    onChange={(e) => setNewInsiderName(e.target.value)}
                    placeholder="Insider name (e.g. Andrew Jassy)"
                    className="rounded-lg bg-[#12161F] border border-white/[0.08] px-3 py-1.5 text-white w-48"
                  />
                  <input
                    type="text"
                    value={newInsiderRole}
                    onChange={(e) => setNewInsiderRole(e.target.value)}
                    placeholder="Role (e.g. CEO · Amazon)"
                    className="rounded-lg bg-[#12161F] border border-white/[0.08] px-3 py-1.5 text-white w-44"
                  />
                  <input
                    type="text"
                    value={newInsiderSymbols}
                    onChange={(e) => setNewInsiderSymbols(e.target.value)}
                    placeholder="Symbols (e.g. NASDAQ:AMZN)"
                    className="rounded-lg bg-[#12161F] border border-white/[0.08] px-3 py-1.5 font-mono-num text-white w-40"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] px-3 py-1.5 font-medium text-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add to Watchlist
                  </button>
                </form>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                    <th className="py-2.5 pr-4">Symbol</th>
                    <th className="py-2.5 px-4">Filer &amp; Role</th>
                    <th className="py-2.5 px-4">Source</th>
                    <th className="py-2.5 px-4">Side</th>
                    <th className="py-2.5 px-4 text-right">Size</th>
                    <th className="py-2.5 px-4">Filed</th>
                    <th className="py-2.5 pl-4 text-right">Post-Trade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filteredTrades.map((tr) => (
                    <tr key={tr.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 pr-4">
                        <button
                          type="button"
                          onClick={() => onJumpToSymbol?.(tr.symbol)}
                          className="font-mono-num font-semibold text-[#3B82F6] hover:underline cursor-pointer"
                        >
                          {tr.ticker}
                        </button>
                        {tr.isCluster && (
                          <span className="ml-2 text-[11px] font-medium text-[#10B981]">
                            Cluster ×{tr.clusterSize}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-white">{tr.personName}</div>
                        <div className="text-xs text-slate-400">{tr.roleOrParty}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-400">
                        {tr.source === "US_CONGRESS" ? "US Congress" : "SEC Form 4"}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-xs font-medium ${
                            tr.transactionType === "BUY" ? "text-[#10B981]" : "text-[#F43F5E]"
                          }`}
                        >
                          {tr.transactionType}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-white">
                        {formatCompactUsd(tr.valueUsd)}
                      </td>
                      <td className="py-3 px-4 font-mono-num text-xs text-slate-400">
                        {tr.filingDate}
                      </td>
                      <td className="py-3 pl-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <span
                            className={`font-mono-num font-medium ${
                              tr.postTradeReturnPct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                            }`}
                          >
                            {formatSignedPct(tr.postTradeReturnPct)}
                          </span>
                          <a
                            href={tr.filingUrl}
                            target="_blank"
                            rel="noreferrer"
                            aria-label="Open filing"
                            className="text-slate-500 hover:text-white"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
