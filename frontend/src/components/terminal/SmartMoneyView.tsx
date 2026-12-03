"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Newspaper, RefreshCw, Sparkles, Upload } from "lucide-react";
import { CotPositioningChart } from "@/components/charts/CotPositioningChart";
import { DEFAULT_SETTINGS, localDb, type AppSettings } from "@/lib/db";
import type { MarketInstrument } from "@/lib/markets";
import {
  COT_CONTRACTS,
  fetchLiveCftcCot,
  getLocalCotSeries,
  parseCotCsv,
  type CotSeries,
} from "@/lib/quant/cot";
import {
  analyzeNewsWithLocalAi,
  getAssetNews,
  type AssetNewsItem,
} from "@/lib/quant/news";
import { ALL_SMART_MONEY_TRADES } from "@/lib/quant/smartMoney";
import { formatCompactUsd, formatNumber, formatSignedPct } from "@/lib/utils";

interface SmartMoneyViewProps {
  activeInstrument?: MarketInstrument;
  settings?: AppSettings;
  onJumpToSymbol?: (symbol: string) => void;
}

export function SmartMoneyView({
  activeInstrument,
  settings = DEFAULT_SETTINGS,
  onJumpToSymbol,
}: SmartMoneyViewProps) {
  const [subTab, setSubTab] = useState<"flows" | "news">("flows");
  const initialContract = activeInstrument?.cotCode || "GC1!";
  const [cotCode, setCotCode] = useState(initialContract);
  const [cotView, setCotView] = useState<"net" | "percentile">("net");
  const [cotSeries, setCotSeries] = useState<CotSeries>(() => getLocalCotSeries(initialContract));
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [sourceFilter, setSourceFilter] = useState<"ALL" | "SEC_FORM_4" | "US_CONGRESS">("ALL");
  const [sideFilter, setSideFilter] = useState<"ALL" | "BUY" | "SELL">("ALL");
  const [onlyActiveSymbol, setOnlyActiveSymbol] = useState(false);
  const csvRef = useRef<HTMLInputElement | null>(null);

  // News & AI Impact state
  const newsSymbol = activeInstrument?.symbol || "NASDAQ:AAPL";
  const [newsItems, setNewsItems] = useState<AssetNewsItem[]>(() => getAssetNews(newsSymbol));
  const [analyzingNews, setAnalyzingNews] = useState(false);

  useEffect(() => {
    setNewsItems(getAssetNews(newsSymbol));
  }, [newsSymbol]);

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

  const filteredTrades = useMemo(() => {
    return ALL_SMART_MONEY_TRADES.filter((tr) => {
      if (onlyActiveSymbol && activeInstrument && tr.symbol !== activeInstrument.symbol) {
        return false;
      }
      if (sourceFilter !== "ALL" && tr.source !== sourceFilter) return false;
      if (sideFilter !== "ALL" && tr.transactionType !== sideFilter) return false;
      return true;
    });
  }, [onlyActiveSymbol, activeInstrument, sourceFilter, sideFilter]);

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

  const latest = cotSeries.points[cotSeries.points.length - 1];

  return (
    <div className="space-y-6">
      {/* Segmented Sub-Tab when inside Workspace (or global toggle for News & AI Impact) */}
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

          {/* CFTC COT Positioning Chart */}
          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  CFTC Commitment of Traders · {cotSeries.name}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">{cotSeries.source}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={cotCode}
                  onChange={(e) => setCotCode(e.target.value)}
                  aria-label="COT Contract"
                  className="rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-1.5 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
                >
                  {COT_CONTRACTS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>

                <div className="inline-flex items-center rounded-lg bg-[#0B0E14] border border-white/[0.08] p-0.5">
                  <button
                    type="button"
                    onClick={() => setCotView("net")}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                      cotView === "net" ? "bg-white/10 text-white" : "text-slate-400"
                    }`}
                  >
                    Net
                  </button>
                  <button
                    type="button"
                    onClick={() => setCotView("percentile")}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                      cotView === "percentile" ? "bg-white/10 text-white" : "text-slate-400"
                    }`}
                  >
                    52W %
                  </button>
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
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  CSV
                </button>
                <input ref={csvRef} type="file" accept=".csv" onChange={handleCotCsv} className="hidden" />
              </div>
            </div>

            {notice && <p className="text-xs text-slate-400">{notice}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pb-3 border-b border-white/[0.08]">
              <div>
                <div className="text-xs text-slate-400">Commercial Hedgers Net</div>
                <div className="mt-1 text-xl font-semibold tabular-nums text-white">
                  {formatNumber(latest?.commercial_net)}
                </div>
                <div className="text-xs text-[#10B981]">
                  {cotSeries.commercialPercentile52w.toFixed(0)}th 52W pct
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Large Speculators Net</div>
                <div className="mt-1 text-xl font-semibold tabular-nums text-white">
                  {formatNumber(latest?.large_spec_net)}
                </div>
                <div className="text-xs text-slate-400">
                  {cotSeries.largeSpecPercentile52w.toFixed(0)}th 52W pct
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Small Traders Net</div>
                <div className="mt-1 text-xl font-semibold tabular-nums text-white">
                  {formatNumber(latest?.small_trader_net)}
                </div>
                <div className="text-xs text-slate-400">{cotSeries.signal}</div>
              </div>
            </div>

            <CotPositioningChart
              points={cotSeries.points}
              contractName={cotSeries.name}
              viewMode={cotView}
            />
          </div>

          {/* SEC Form 4 Insiders & US Congress Disclosures */}
          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  SEC Form 4 Insiders &amp; US Congress Disclosures
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Executive cluster buys/sells and Congressional PTR filings with post-trade returns
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {activeInstrument && (
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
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
                  className="rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#3B82F6]"
                >
                  <option value="ALL">All Sources</option>
                  <option value="SEC_FORM_4">SEC Form 4</option>
                  <option value="US_CONGRESS">US Congress</option>
                </select>

                <select
                  value={sideFilter}
                  onChange={(e) => setSideFilter(e.target.value as typeof sideFilter)}
                  aria-label="Filter side"
                  className="rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#3B82F6]"
                >
                  <option value="ALL">Buys &amp; Sells</option>
                  <option value="BUY">Buys Only</option>
                  <option value="SELL">Sells Only</option>
                </select>
              </div>
            </div>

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
