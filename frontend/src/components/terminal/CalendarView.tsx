"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { EChartsOption } from "echarts";
import {
  Camera,
  Download,
  ExternalLink,
  RefreshCw,
  StickyNote,
  Trash2,
} from "lucide-react";
import { EChartWrapper } from "@/components/charts/EChartWrapper";
import {
  localDb,
  type CalendarNoteEntry,
  type WatchlistEntry,
} from "@/lib/db";
import { exportEChartContainerAsPng } from "@/lib/exportChart";
import {
  fetchLivePolymarketOdds,
  serializeCalendarToCsv,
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

function downloadTextFile(content: string, fileName: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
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

  // Personal Calendar Date Notes & Reminders (SQLite persisted)
  const [calendarNotes, setCalendarNotes] = useState<CalendarNoteEntry[]>([]);
  const [selectedNoteDate, setSelectedNoteDate] = useState<string>("2026-12-14");
  const [noteDraft, setNoteDraft] = useState<string>("");
  const [noteSavedFeedback, setNoteSavedFeedback] = useState(false);

  const epsChartBoxRef = useRef<HTMLDivElement | null>(null);
  const revChartBoxRef = useRef<HTMLDivElement | null>(null);
  const divChartBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    localDb.getCalendarNotes().then((list) => {
      if (cancelled) return;
      setCalendarNotes(list);
      const found = list.find((n) => n.date === "2026-12-14");
      if (found) setNoteDraft(found.content);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const notesByDate = useMemo(() => {
    const m = new Map<string, CalendarNoteEntry>();
    calendarNotes.forEach((n) => m.set(n.date, n));
    return m;
  }, [calendarNotes]);

  const selectDateForNote = (date: string) => {
    setSelectedNoteDate(date);
    setNoteDraft(notesByDate.get(date)?.content ?? "");
  };

  const handleSaveDateNote = async () => {
    const next = await localDb.saveCalendarNote(selectedNoteDate, noteDraft);
    setCalendarNotes(next);
    setNoteSavedFeedback(true);
    setTimeout(() => setNoteSavedFeedback(false), 1600);
  };

  const handleDeleteDateNote = async (date: string) => {
    const next = await localDb.deleteCalendarNote(date);
    setCalendarNotes(next);
    if (selectedNoteDate === date) setNoteDraft("");
  };

  // If navigated directly from a stock's Valuation tab ("Next Earnings →"), focus that stock
  useEffect(() => {
    if (!initialSymbol) return;
    const match = UPCOMING_EARNINGS.find(
      (e) => e.symbol === initialSymbol.toUpperCase()
    );
    if (match) {
      setEventType("earnings");
      setSelectedEarningsId(match.id);
      selectDateForNote(match.date);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const handleExportCsv = () => {
    const csv = serializeCalendarToCsv(eventType, filteredEarnings, filteredDividends);
    downloadTextFile(
      csv,
      `Forecaster_Calendar_${eventType}_${viewSpan}.csv`,
      "text/csv;charset=utf-8"
    );
  };

  const handleExportJson = () => {
    const payload = eventType === "earnings" ? filteredEarnings : filteredDividends;
    downloadTextFile(
      JSON.stringify(payload, null, 2),
      `Forecaster_Calendar_${eventType}_${viewSpan}.json`,
      "application/json;charset=utf-8"
    );
  };

  // EPS Actual vs Estimate Chart
  const epsOption: EChartsOption = useMemo(() => {
    const hist = activeEarnings.epsHistory;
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
          itemStyle: { color: "#10B981" },
          data: hist.map((h) => ({
            value: h.actual,
            itemStyle: { color: h.beat ? "#10B981" : "#F43F5E" },
          })),
        },
      ],
    };
  }, [activeEarnings]);

  // Revenue Actual vs Estimate Chart
  const revenueOption: EChartsOption = useMemo(() => {
    const hist = activeEarnings.revenueHistory;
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
          const row = hist[idx];
          if (!row) return "";
          return `<div style="font-weight:600;margin-bottom:4px">${row.quarter} Revenue</div>
            <div>Estimate: <b>$${row.estimateB.toFixed(2)}B</b></div>
            <div>Actual: <b>$${row.actualB.toFixed(2)}B</b></div>
            <div style="color:${row.beat ? "#10B981" : "#F43F5E"}">Surprise: ${
            row.surprisePct >= 0 ? "+" : ""
          }${row.surprisePct.toFixed(2)}%</div>`;
        },
      },
      legend: { top: 0, right: 0, textStyle: { color: "#94A3B8", fontSize: 11 } },
      grid: { left: 50, right: 16, top: 34, bottom: 26 },
      xAxis: {
        type: "category",
        data: hist.map((h) => h.quarter),
        axisLine: { lineStyle: { color: "rgba(255,255,255,0.1)" } },
        axisLabel: { color: "#94A3B8", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: "#94A3B8", fontSize: 11, formatter: "${value}B" },
        splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } },
      },
      series: [
        {
          name: "Rev Estimate ($B)",
          type: "bar",
          barMaxWidth: 16,
          itemStyle: { color: "rgba(148, 163, 184, 0.45)", borderRadius: [3, 3, 0, 0] },
          data: hist.map((h) => h.estimateB),
        },
        {
          name: "Rev Actual ($B)",
          type: "bar",
          barMaxWidth: 16,
          itemStyle: { color: "#10B981" },
          data: hist.map((h) => ({
            value: h.actualB,
            itemStyle: {
              color: h.beat ? "#10B981" : "#F43F5E",
              borderRadius: [3, 3, 0, 0],
            },
          })),
        },
      ],
    };
  }, [activeEarnings]);

  const divYieldOption: EChartsOption = useMemo(() => {
    return {
      animation: false,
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
      {/* Header + Controls + CSV/JSON Export */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Upcoming Calendar</h1>
          <p className="mt-1 text-sm text-slate-400">
            Earnings (EPS &amp; Revenue beats), Dividends, Polymarket odds, CSV/JSON export, and
            personal date reminders.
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

          <button
            type="button"
            onClick={handleExportCsv}
            data-testid="calendar-export-csv-btn"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#12161F] hover:bg-white/[0.08] border border-white/[0.08] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            data-testid="calendar-export-json-btn"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#12161F] hover:bg-white/[0.08] border border-white/[0.08] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            JSON
          </button>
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
          {/* Left: Day Breakdown List + Personal Date Notes Editor */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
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
                <div className="space-y-4 max-h-[470px] overflow-y-auto terminal-scroll pr-1">
                  {groupedEarningsByDate.map((grp) => {
                    const hasDateNote = notesByDate.has(grp.date);
                    return (
                      <div key={grp.date} className="space-y-2">
                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => selectDateForNote(grp.date)}
                            data-testid={`calendar-date-header-${grp.date}`}
                            className="inline-flex items-center gap-2 font-mono-num text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
                          >
                            <span>{grp.date}</span>
                            {hasDateNote && (
                              <span
                                data-testid={`calendar-note-dot-${grp.date}`}
                                title={notesByDate.get(grp.date)?.content}
                                className="w-2 h-2 rounded-full bg-amber-400 inline-block"
                              />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => selectDateForNote(grp.date)}
                            className="text-[11px] text-slate-500 hover:text-[#3B82F6] cursor-pointer"
                          >
                            {hasDateNote ? "Edit note" : "+ Add note"}
                          </button>
                        </div>

                        <div className="space-y-2">
                          {grp.events.map((ev) => {
                            const selected = ev.id === activeEarnings.id;
                            return (
                              <button
                                key={ev.id}
                                type="button"
                                onClick={() => {
                                  setSelectedEarningsId(ev.id);
                                  selectDateForNote(ev.date);
                                }}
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
                                    $
                                    {ev.marketCapB >= 1000
                                      ? `${(ev.marketCapB / 1000).toFixed(2)}T`
                                      : `${ev.marketCapB.toFixed(0)}B`}
                                  </div>
                                  <div className="text-[11px] text-slate-400">
                                    Est ${ev.epsEstimate.toFixed(2)} · ${ev.revenueEstimateB}B
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Personal Calendar Date Notes & Reminders (SQLite `calendar_notes`) */}
            <div
              data-testid="calendar-date-notes-card"
              className="rounded-xl bg-[#12161F] border border-white/[0.08] p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StickyNote className="w-4 h-4 text-amber-400" />
                  <h3 className="text-sm font-semibold text-white">Personal Date Reminder</h3>
                </div>
                <input
                  type="date"
                  value={selectedNoteDate}
                  onChange={(e) => selectDateForNote(e.target.value)}
                  className="rounded-md bg-[#0B0E14] border border-white/[0.08] px-2 py-1 font-mono-num text-xs text-white"
                />
              </div>

              <textarea
                rows={3}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder={`Write a reminder or trade checklist for ${selectedNoteDate}...`}
                data-testid="calendar-note-textarea"
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] p-2.5 text-xs text-slate-200 focus:outline-none focus:border-[#3B82F6]"
              />

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500">
                  {noteSavedFeedback
                    ? "Saved to SQLite calendar_notes"
                    : `${calendarNotes.length} active date reminders`}
                </span>
                <div className="flex items-center gap-2">
                  {notesByDate.has(selectedNoteDate) && (
                    <button
                      type="button"
                      onClick={() => handleDeleteDateNote(selectedNoteDate)}
                      data-testid="calendar-note-delete-btn"
                      className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] hover:bg-[#F43F5E]/20 px-2.5 py-1.5 text-xs text-slate-300 hover:text-[#F43F5E] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Delete
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveDateNote}
                    data-testid="calendar-note-save-btn"
                    className="rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                  >
                    Save Note
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Per-Stock Earnings Deep-Dive Panel */}
          <div data-testid="earnings-detail-panel" className="lg:col-span-7 space-y-6">
            {/* EPS Actual vs Estimate */}
            <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-white">
                      {activeEarnings.companyName} ({activeEarnings.ticker})
                    </h2>
                    <span className="rounded-full bg-[#10B981]/15 text-[#10B981] px-2.5 py-0.5 font-mono-num text-xs font-semibold">
                      EPS {activeEarnings.historicalBeatRatePct.toFixed(0)}% Beat
                    </span>
                    <span
                      data-testid="revenue-beat-rate-badge"
                      className="rounded-full bg-[#3B82F6]/15 text-[#3B82F6] px-2.5 py-0.5 font-mono-num text-xs font-semibold"
                    >
                      Rev {activeEarnings.historicalRevenueBeatRatePct.toFixed(0)}% Beat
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

              <div ref={epsChartBoxRef} data-testid="eps-history-chart" className="h-[220px] w-full">
                <EChartWrapper option={epsOption} />
              </div>
            </div>

            {/* Revenue Actual vs Estimate Chart */}
            <div
              data-testid="revenue-history-card"
              className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Revenue Actual vs. Estimate ($B)
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Historical top-line beat rate:{" "}
                    <span className="font-mono-num text-[#10B981] font-semibold">
                      {activeEarnings.historicalRevenueBeatRatePct.toFixed(1)}%
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    exportEChartContainerAsPng(
                      revChartBoxRef.current,
                      `Forecaster_${activeEarnings.ticker}_RevenueBeats.png`,
                      `${activeEarnings.symbol} · Revenue Actual vs Estimate`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] px-2.5 py-1.5 text-xs text-slate-300 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  PNG
                </button>
              </div>
              <div ref={revChartBoxRef} data-testid="revenue-history-chart" className="h-[200px] w-full">
                <EChartWrapper option={revenueOption} />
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
                <div style={{ width: `${(ratings.strongBuy / totalAnalysts) * 100}%` }} className="bg-[#10B981]" />
                <div style={{ width: `${(ratings.buy / totalAnalysts) * 100}%` }} className="bg-[#34D399]" />
                <div style={{ width: `${(ratings.hold / totalAnalysts) * 100}%` }} className="bg-slate-500" />
                <div style={{ width: `${(ratings.sell / totalAnalysts) * 100}%` }} className="bg-[#FB7185]" />
                <div style={{ width: `${(ratings.strongSell / totalAnalysts) * 100}%` }} className="bg-[#F43F5E]" />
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
