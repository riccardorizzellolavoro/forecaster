"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { EChartsOption } from "echarts";
import { Camera, ExternalLink, RefreshCw } from "lucide-react";
import { EChartWrapper } from "@/components/charts/EChartWrapper";
import type { WatchlistEntry } from "@/lib/db";
import { exportEChartContainerAsPng } from "@/lib/exportChart";
import {
  fetchLivePolymarketOdds,
  UPCOMING_DIVIDENDS,
  UPCOMING_EARNINGS,
  type DividendCalendarEvent,
  type EarningsCalendarEvent,
  type PolymarketEventOdds,
} from "@/lib/quant/calendar";
import { formatCompactUsd } from "@/lib/utils";

interface CalendarViewProps {
  watchlist: WatchlistEntry[];
  initialSymbol?: string | null;
  onJumpToSymbol: (symbol: string) => void;
}

export function CalendarView({
  watchlist,
  initialSymbol,
  onJumpToSymbol,
}: CalendarViewProps) {
  const [eventType, setEventType] = useState<"earnings" | "dividends">("earnings");
  const [viewSpan, setViewSpan] = useState<"monthly" | "weekly">("monthly");
  const [marketFilter, setMarketFilter] = useState<"ALL" | "US" | "EU" | "Asia">("ALL");
  const [sectorFilter, setSectorFilter] = useState<string>("ALL");
  const [watchlistOnly, setWatchlistOnly] = useState(false);

  const [selectedEarningsId, setSelectedEarningsId] = useState<string>(
    UPCOMING_EARNINGS[0].id
  );
  const [selectedDividendId, setSelectedDividendId] = useState<string>(
    UPCOMING_DIVIDENDS[0].id
  );
  const [livePolyMap, setLivePolyMap] = useState<Record<string, PolymarketEventOdds>>({});
  const [syncingPoly, setSyncingPoly] = useState(false);
  const epsChartBoxRef = useRef<HTMLDivElement | null>(null);
  const divChartBoxRef = useRef<HTMLDivElement | null>(null);

  // If navigated directly from a stock's Valuation tab ("Next Earnings →"), focus that stock
  useEffect(() => {
    if (!initialSymbol) return;
    const match = UPCOMING_EARNINGS.find(
      (e) => e.symbol === initialSymbol.toUpperCase()
    );
    if (match) {
      setEventType("earnings");
      setSelectedEarningsId(match.id);
    }
  }, [initialSymbol]);

  const watchlistSet = useMemo(() => new Set(watchlist.map((w) => w.symbol)), [watchlist]);

  const sectors = useMemo(() => {
    const s = new Set<string>();
    UPCOMING_EARNINGS.forEach((e) => s.add(e.sector));
    UPCOMING_DIVIDENDS.forEach((d) => s.add(d.sector));
    return ["ALL", ...Array.from(s).sort()];
  }, []);

  const filteredEarnings = useMemo(() => {
    return UPCOMING_EARNINGS.filter((ev) => {
      if (viewSpan === "weekly" && (ev.date < "2026-12-10" || ev.date > "2026-12-17")) {
        return false;
      }
      if (marketFilter !== "ALL" && ev.market !== marketFilter) return false;
      if (sectorFilter !== "ALL" && ev.sector !== sectorFilter) return false;
      if (watchlistOnly && !watchlistSet.has(ev.symbol)) return false;
      return true;
    }).sort((a, b) => b.marketCapB - a.marketCapB);
  }, [viewSpan, marketFilter, sectorFilter, watchlistOnly, watchlistSet]);

  const filteredDividends = useMemo(() => {
    return UPCOMING_DIVIDENDS.filter((ev) => {
      if (viewSpan === "weekly" && (ev.exDate < "2026-12-10" || ev.exDate > "2026-12-17")) {
        return false;
      }
      if (marketFilter !== "ALL" && ev.market !== marketFilter) return false;
      if (sectorFilter !== "ALL" && ev.sector !== sectorFilter) return false;
      if (watchlistOnly && !watchlistSet.has(ev.symbol)) return false;
      return true;
    }).sort((a, b) => b.marketCapB - a.marketCapB);
  }, [viewSpan, marketFilter, sectorFilter, watchlistOnly, watchlistSet]);

  // Group filtered earnings by date (each day's companies sorted by Market Cap desc)
  const groupedEarningsByDate = useMemo(() => {
    const map = new Map<string, EarningsCalendarEvent[]>();
    for (const ev of filteredEarnings) {
      const arr = map.get(ev.date) ?? [];
      arr.push(ev);
      map.set(ev.date, arr);
    }
    return Array.from(map.entries())
      .sort(([d1], [d2]) => d1.localeCompare(d2))
      .map(([date, list]) => ({
        date,
        events: list.sort((a, b) => b.marketCapB - a.marketCapB),
      }));
  }, [filteredEarnings]);

  const activeEarnings: EarningsCalendarEvent =
    filteredEarnings.find((e) => e.id === selectedEarningsId) ??
    UPCOMING_EARNINGS.find((e) => e.id === selectedEarningsId) ??
    UPCOMING_EARNINGS[0];

  const activeDividend: DividendCalendarEvent =
    filteredDividends.find((d) => d.id === selectedDividendId) ??
    UPCOMING_DIVIDENDS[0];

  const activePoly = livePolyMap[activeEarnings.symbol] ?? activeEarnings.polymarket;

  const handleSyncPolymarket = async () => {
    setSyncingPoly(true);
    try {
      const updated = await fetchLivePolymarketOdds(
        activeEarnings.polymarket,
        activeEarnings.ticker,
        activeEarnings.companyName
      );
      setLivePolyMap((prev) => ({ ...prev, [activeEarnings.symbol]: updated }));
    } finally {
      setSyncingPoly(false);
    }
  };

  // EPS Actual vs Estimate Chart (green beat, red miss)
  const epsOption: EChartsOption = useMemo(() => {
    const hist = activeEarnings.epsHistory;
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
      grid: { left: 44, right: 16, top: 34, bottom: 26 },
      xAxis: {
        type: "category",
        data: hist.map((h) => h.quarter),
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.1)" } },
        axisLabel: { color: "#94A3B8", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: "#94A3B8", fontSize: 11, formatter: "${value}" },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
      },
      series: [
        {
          name: "EPS Estimate",
          type: "scatter",
          symbolSize: 11,
          itemStyle: { color: "#94A3B8", borderColor: "#E2E8F0", borderWidth: 1.5 },
          data: hist.map((h) => h.estimate),
        },
        {
          name: "EPS Actual",
          type: "scatter",
          symbolSize: 14,
          data: hist.map((h) => ({
            value: h.actual,
            itemStyle: { color: h.beat ? "#10B981" : "#F43F5E" },
          })),
        },
      ],
    };
  }, [activeEarnings]);

  const divYieldOption: EChartsOption = useMemo(() => {
    return {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#0B0E14",
        borderColor: "rgba(255,255,255,0.12)",
        textStyle: { color: "#E2E8F0", fontSize: 12 },
      },
      grid: { left: 46, right: 16, top: 24, bottom: 26 },
      xAxis: {
        type: "category",
        data: activeDividend.yieldHistory.map((h) => h.year),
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
          name: "Dividend Yield (%)",
          type: "line",
          smooth: 0.25,
          symbolSize: 8,
          lineStyle: { color: "#10B981", width: 2.4 },
          itemStyle: { color: "#10B981" },
          areaStyle: { color: "rgba(16, 185, 129, 0.14)" },
          data: activeDividend.yieldHistory.map((h) => h.yieldPct),
        },
      ],
    };
  }, [activeDividend]);

  const ratings = activeEarnings.analystRatings;
  const totalAnalysts =
    ratings.strongBuy + ratings.buy + ratings.hold + ratings.sell + ratings.strongSell || 1;

  return (
    <div data-testid="calendar-view" className="space-y-6">
      {/* Header + Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Upcoming Calendar</h1>
          <p className="mt-1 text-sm text-slate-400">
            Earnings &amp; dividend schedules sorted by market cap, EPS beat rates, analyst
            consensus, and Polymarket odds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg bg-[#12161F] border border-white/[0.08] p-0.5">
            <button
              type="button"
              onClick={() => setEventType("earnings")}
              data-testid="cal-type-earnings"
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                eventType === "earnings" ? "bg-white/10 text-white" : "text-slate-400"
              }`}
            >
              Earnings
            </button>
            <button
              type="button"
              onClick={() => setEventType("dividends")}
              data-testid="cal-type-dividends"
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                eventType === "dividends" ? "bg-white/10 text-white" : "text-slate-400"
              }`}
            >
              Dividends
            </button>
          </div>

          <div className="inline-flex items-center rounded-lg bg-[#12161F] border border-white/[0.08] p-0.5">
            <button
              type="button"
              onClick={() => setViewSpan("monthly")}
              data-testid="cal-span-monthly"
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                viewSpan === "monthly" ? "bg-white/10 text-white" : "text-slate-400"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setViewSpan("weekly")}
              data-testid="cal-span-weekly"
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                viewSpan === "weekly" ? "bg-white/10 text-white" : "text-slate-400"
              }`}
            >
              Weekly
            </button>
          </div>
        </div>
      </div>

      {/* Filter Strip */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <select
          value={marketFilter}
          onChange={(e) => setMarketFilter(e.target.value as typeof marketFilter)}
          aria-label="Filter market"
          className="rounded-lg bg-[#12161F] border border-white/[0.08] px-3 py-1.5 text-white focus:outline-none focus:border-[#3B82F6]"
        >
          <option value="ALL">All Markets</option>
          <option value="US">United States</option>
          <option value="EU">Europe</option>
          <option value="Asia">Asia</option>
        </select>

        <select
          value={sectorFilter}
          onChange={(e) => setSectorFilter(e.target.value)}
          aria-label="Filter sector"
          className="rounded-lg bg-[#12161F] border border-white/[0.08] px-3 py-1.5 text-white focus:outline-none focus:border-[#3B82F6]"
        >
          {sectors.map((s) => (
            <option key={s} value={s}>
              {s === "ALL" ? "All Sectors" : s}
            </option>
          ))}
        </select>

        <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={watchlistOnly}
            onChange={(e) => setWatchlistOnly(e.target.checked)}
            className="accent-[#3B82F6]"
          />
          Watchlist only
        </label>
      </div>

      {/* ================= EARNINGS CALENDAR + DETAIL PANEL ================= */}
      {eventType === "earnings" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Day Breakdown List Sorted by Market Cap */}
          <div className="lg:col-span-5 rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                {viewSpan === "monthly" ? "December 2026 Schedule" : "Next 7 Days Schedule"}
              </h2>
              <span className="text-xs text-slate-500">Sorted by Market Cap</span>
            </div>

            {groupedEarningsByDate.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                No earnings events match the active filters.
              </p>
            ) : (
              <div className="space-y-4 max-h-[620px] overflow-y-auto terminal-scroll pr-1">
                {groupedEarningsByDate.map((grp) => (
                  <div key={grp.date} className="space-y-2">
                    <div className="font-mono-num text-xs font-medium text-slate-400">
                      {grp.date}
                    </div>
                    <div className="space-y-2">
                      {grp.events.map((ev) => {
                        const selected = ev.id === activeEarnings.id;
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => setSelectedEarningsId(ev.id)}
                            data-testid={`calendar-earnings-${ev.ticker}`}
                            className={`w-full rounded-lg p-3.5 text-left transition cursor-pointer flex items-center justify-between gap-3 border ${
                              selected
                                ? "bg-[#3B82F6]/12 border-[#3B82F6]/50"
                                : "bg-[#0B0E14] border-white/[0.06] hover:border-white/20"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono-num text-sm font-semibold text-white">
                                  {ev.ticker}
                                </span>
                                <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono-num text-[10px] text-slate-300">
                                  {ev.timeOfDay}
                                </span>
                              </div>
                              <div className="text-xs text-slate-400 truncate mt-0.5">
                                {ev.companyName}
                              </div>
                            </div>

                            <div className="text-right font-mono-num shrink-0">
                              <div className="text-xs font-semibold text-white">
                                ${ev.marketCapB >= 1000 ? `${(ev.marketCapB / 1000).toFixed(2)}T` : `${ev.marketCapB.toFixed(0)}B`}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                Est ${ev.epsEstimate.toFixed(2)}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: Per-Stock Earnings Deep-Dive Panel */}
          <div
            data-testid="earnings-detail-panel"
            className="lg:col-span-7 space-y-6"
          >
            {/* Header + EPS Actual vs Estimate Chart + PNG Export */}
            <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-lg font-semibold text-white">
                      {activeEarnings.companyName} ({activeEarnings.ticker})
                    </h2>
                    <span className="rounded-full bg-[#10B981]/15 text-[#10B981] px-2.5 py-0.5 font-mono-num text-xs font-semibold">
                      {activeEarnings.historicalBeatRatePct.toFixed(0)}% Beat Rate
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Reports {activeEarnings.date} ({activeEarnings.timeOfDay}) · EPS Est{" "}
                    <span className="font-mono-num text-slate-200">
                      ${activeEarnings.epsEstimate.toFixed(2)}
                    </span>{" "}
                    · Rev Est{" "}
                    <span className="font-mono-num text-slate-200">
                      ${activeEarnings.revenueEstimateB.toFixed(1)}B
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onJumpToSymbol(activeEarnings.symbol)}
                    className="rounded-lg bg-white/[0.06] hover:bg-[#3B82F6] px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-white cursor-pointer"
                  >
                    Open Workspace
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      exportEChartContainerAsPng(
                        epsChartBoxRef.current,
                        `Forecaster_${activeEarnings.ticker}_Earnings.png`,
                        `${activeEarnings.symbol} · Historical EPS Actual vs Estimate`
                      )
                    }
                    data-testid="earnings-export-png-btn"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Export PNG
                  </button>
                </div>
              </div>

              <div ref={epsChartBoxRef} data-testid="eps-history-chart" className="h-[240px] w-full">
                <EChartWrapper option={epsOption} />
              </div>
            </div>

            {/* Analyst Rating Distribution Bar */}
            <div
              data-testid="analyst-ratings-card"
              className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Analyst Rating Distribution</h3>
                <span className="font-mono-num text-xs text-slate-400">
                  {totalAnalysts} covering analysts
                </span>
              </div>

              <div className="h-3 w-full rounded-full overflow-hidden flex bg-[#0B0E14]">
                <div
                  style={{ width: `${(ratings.strongBuy / totalAnalysts) * 100}%` }}
                  className="bg-[#10B981]"
                />
                <div
                  style={{ width: `${(ratings.buy / totalAnalysts) * 100}%` }}
                  className="bg-[#34D399]"
                />
                <div
                  style={{ width: `${(ratings.hold / totalAnalysts) * 100}%` }}
                  className="bg-slate-500"
                />
                <div
                  style={{ width: `${(ratings.sell / totalAnalysts) * 100}%` }}
                  className="bg-[#FB7185]"
                />
                <div
                  style={{ width: `${(ratings.strongSell / totalAnalysts) * 100}%` }}
                  className="bg-[#F43F5E]"
                />
              </div>

              <div className="grid grid-cols-5 gap-2 text-center text-xs">
                {[
                  { label: "Strong Buy", count: ratings.strongBuy, color: "text-[#10B981]" },
                  { label: "Buy", count: ratings.buy, color: "text-emerald-300" },
                  { label: "Hold", count: ratings.hold, color: "text-slate-300" },
                  { label: "Sell", count: ratings.sell, color: "text-rose-300" },
                  { label: "Strong Sell", count: ratings.strongSell, color: "text-[#F43F5E]" },
                ].map((r) => (
                  <div key={r.label} className="rounded-lg bg-[#0B0E14] py-2 px-1">
                    <div className={`font-mono-num text-sm font-semibold ${r.color}`}>
                      {r.count}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">{r.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Polymarket Prediction Market Odds Card */}
            <div
              data-testid="polymarket-odds-card"
              className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#3B82F6]">
                      Polymarket Odds
                    </span>
                    <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-slate-400">
                      {activePoly.source}
                    </span>
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-white">
                    {activePoly.question}
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={syncingPoly}
                    onClick={handleSyncPolymarket}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-2.5 py-1.5 text-xs text-slate-300 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${syncingPoly ? "animate-spin" : ""}`} />
                    Live Sync
                  </button>
                  <a
                    href={activePoly.marketUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#3B82F6]/15 hover:bg-[#3B82F6]/25 px-2.5 py-1.5 text-xs font-medium text-[#3B82F6]"
                  >
                    Contract
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono-num">
                  <span className="text-[#10B981] font-semibold">
                    YES {activePoly.yesProbabilityPct}%
                  </span>
                  <span className="text-slate-400">
                    Vol {formatCompactUsd(activePoly.volumeUsd)}
                  </span>
                  <span className="text-[#F43F5E] font-semibold">
                    NO {activePoly.noProbabilityPct}%
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-[#F43F5E]/30">
                  <div
                    style={{ width: `${activePoly.yesProbabilityPct}%` }}
                    className="bg-[#10B981]"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ================= DIVIDENDS SUB-VIEW ================= */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-xl bg-[#12161F] border border-white/[0.08] overflow-hidden">
            <div className="px-6 py-4 border-b border-white/[0.08]">
              <h2 className="text-sm font-semibold text-white">Upcoming Ex-Dividend Schedule</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Click any company to inspect its 6-year dividend yield history
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                    <th className="py-3 px-6">Company</th>
                    <th className="py-3 px-4">Ex-Date</th>
                    <th className="py-3 px-4 text-right">Payout</th>
                    <th className="py-3 px-6 text-right">Annual Yield</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filteredDividends.map((d) => {
                    const selected = d.id === activeDividend.id;
                    return (
                      <tr
                        key={d.id}
                        onClick={() => setSelectedDividendId(d.id)}
                        className={`cursor-pointer transition ${
                          selected ? "bg-[#3B82F6]/10" : "hover:bg-white/[0.02]"
                        }`}
                      >
                        <td className="py-3 px-6">
                          <div className="font-mono-num font-semibold text-white">{d.ticker}</div>
                          <div className="text-xs text-slate-400">{d.companyName}</div>
                        </td>
                        <td className="py-3 px-4 font-mono-num text-xs text-slate-300">
                          {d.exDate}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num text-white">
                          ${d.payoutAmount.toFixed(2)}
                        </td>
                        <td className="py-3 px-6 text-right font-mono-num font-semibold text-[#10B981]">
                          {d.annualYieldPct.toFixed(2)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Historical Dividend Yield Trend · {activeDividend.ticker}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Ex-Date {activeDividend.exDate} · Pay Date {activeDividend.payDate} ·{" "}
                  {activeDividend.frequency} ${activeDividend.payoutAmount.toFixed(2)}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  exportEChartContainerAsPng(
                    divChartBoxRef.current,
                    `Forecaster_${activeDividend.ticker}_DividendYield.png`,
                    `${activeDividend.symbol} · Historical Dividend Yield`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                PNG
              </button>
            </div>

            <div ref={divChartBoxRef} className="h-[280px] w-full">
              <EChartWrapper option={divYieldOption} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
