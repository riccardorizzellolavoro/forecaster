"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Columns2,
  Grid2x2,
  Search,
  Sparkles,
  Square,
  Star,
  StickyNote,
} from "lucide-react";
import { AiAnalystDrawer } from "@/components/terminal/AiAnalystDrawer";
import { CalendarView } from "@/components/terminal/CalendarView";
import { CommandPalette } from "@/components/terminal/CommandPalette";
import { LeftIconRail, type TopViewId } from "@/components/terminal/LeftIconRail";
import { MacroView } from "@/components/terminal/MacroView";
import { MoodDrawdownTab } from "@/components/terminal/MoodDrawdownTab";
import { NotesDrawer } from "@/components/terminal/NotesDrawer";
import { ScreenerView } from "@/components/terminal/ScreenerView";
import { SeasonalityTab } from "@/components/terminal/SeasonalityTab";
import { SettingsView } from "@/components/terminal/SettingsView";
import { SmartMoneyView } from "@/components/terminal/SmartMoneyView";
import { ValuationQualityTab } from "@/components/terminal/ValuationQualityTab";
import { WatchlistView } from "@/components/terminal/WatchlistView";
import { TradingViewAdvancedChart } from "@/components/tradingview/TradingViewAdvancedChart";
import type { TerminalContextSnapshot } from "@/lib/ai/analyst";
import {
  DEFAULT_SETTINGS,
  localDb,
  type AppSettings,
  type LayoutMode,
  type ValuationOverride,
  type WatchlistEntry,
} from "@/lib/db";
import { resolveInstrument } from "@/lib/markets";
import { getLocalCotSeries } from "@/lib/quant/cot";
import { computeFundamentalsDetail } from "@/lib/quant/fundamentals";
import { computeMoodAndDrawdown } from "@/lib/quant/moodDrawdown";
import { getAssetNews } from "@/lib/quant/news";
import { computeLocalPattern } from "@/lib/quant/pattern";
import { computeLocalSeasonality } from "@/lib/quant/seasonality";
import { getTradesForSymbol } from "@/lib/quant/smartMoney";
import { computeLocalValuation } from "@/lib/quant/valuation";
import { formatCompactUsd, formatSignedPct } from "@/lib/utils";

type WorkspaceTab = "chart" | "valuation" | "seasonality" | "mood" | "smart-money";

export default function ForecasterPortableApp() {
  const [hydrated, setHydrated] = useState(false);
  const [activeView, setActiveView] = useState<TopViewId>("workspace");
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>("chart");
  const [calendarFocusSymbol, setCalendarFocusSymbol] = useState<string | null>(null);

  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [watchlist, setWatchlist] = useState<WatchlistEntry[]>([]);
  const [focusedSlot, setFocusedSlot] = useState<number>(0);

  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [hasNote, setHasNote] = useState(false);
  const [showInsiderOverlay, setShowInsiderOverlay] = useState(false);

  const [valOverride, setValOverride] = useState<ValuationOverride>({
    enabledModels: ["dcf", "eva", "peter_lynch", "ev_sales"],
  });

  // Load persisted SQLite state immediately on boot
  useEffect(() => {
    let cancelled = false;
    Promise.all([localDb.getSettings(), localDb.getWatchlist()])
      .then(([savedSettings, savedWatchlist]) => {
        if (cancelled) return;
        setSettings(savedSettings);
        setWatchlist(savedWatchlist);
        setHydrated(true);
      })
      .catch(() => {
        if (!cancelled) setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeSymbol = settings.activeSymbol;
  const activeInstrument = useMemo(() => resolveInstrument(activeSymbol), [activeSymbol]);

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    Promise.all([
      localDb.getNote(activeSymbol),
      localDb.getValuationOverride(activeSymbol),
    ]).then(([noteText, savedOverride]) => {
      if (cancelled) return;
      setHasNote(noteText.trim().length > 0);
      setValOverride(
        savedOverride ?? { enabledModels: ["dcf", "eva", "peter_lynch", "ev_sales"] }
      );
    });
    return () => {
      cancelled = true;
    };
  }, [activeSymbol, hydrated]);

  // Global keyboard shortcuts: Cmd+K (Symbol Palette), Cmd+J (AI Analyst Drawer)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdkOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setAiOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleSelectSymbol = useCallback(
    async (rawSymbol: string, targetTab?: WorkspaceTab) => {
      const resolved = resolveInstrument(rawSymbol);
      const nextGrid = [...settings.gridSymbols];
      const slot = settings.layoutMode === 1 ? 0 : Math.min(focusedSlot, settings.layoutMode - 1);
      nextGrid[slot] = resolved.symbol;
      const next = await localDb.saveSettings({
        activeSymbol: resolved.symbol,
        gridSymbols: nextGrid,
      });
      setSettings(next);
      setActiveView("workspace");
      if (targetTab) setWorkspaceTab(targetTab);
    },
    [settings.gridSymbols, settings.layoutMode, focusedSlot]
  );

  const handleOpenEarningsForSymbol = useCallback((symbol: string) => {
    setCalendarFocusSymbol(symbol);
    setActiveView("calendar");
  }, []);

  const handleSetLayoutMode = useCallback(async (mode: LayoutMode) => {
    setFocusedSlot(0);
    const next = await localDb.saveSettings({ layoutMode: mode });
    setSettings(next);
  }, []);

  const handleToggleStar = useCallback(
    async (symbol: string, label?: string, category?: string) => {
      const nextList = await localDb.toggleWatchlist(symbol, label, category);
      setWatchlist(nextList);
    },
    []
  );

  const handleUpdateValuationOverride = useCallback(
    async (next: ValuationOverride) => {
      setValOverride(next);
      await localDb.saveValuationOverride(activeSymbol, next);
    },
    [activeSymbol]
  );

  const handleResetValuationOverride = useCallback(async () => {
    const clean: ValuationOverride = {
      enabledModels: ["dcf", "eva", "peter_lynch", "ev_sales"],
    };
    setValOverride(clean);
    await localDb.saveValuationOverride(activeSymbol, clean);
  }, [activeSymbol]);

  // Live 4-Pill At-a-Glance & Terminal-Wide Quant Summaries for active symbol
  const valuation = useMemo(
    () => computeLocalValuation(activeSymbol, valOverride),
    [activeSymbol, valOverride]
  );

  const fundamentals = useMemo(
    () => (activeInstrument.isEquity ? computeFundamentalsDetail(activeSymbol) : null),
    [activeSymbol, activeInstrument.isEquity]
  );

  const seasonal30d = useMemo(
    () => computeLocalSeasonality(activeSymbol, 337, 2, 20).selected_window,
    [activeSymbol]
  );

  const patternSummary = useMemo(
    () => computeLocalPattern(activeSymbol, 30, 30),
    [activeSymbol]
  );

  const moodSummary = useMemo(() => computeMoodAndDrawdown(activeSymbol), [activeSymbol]);

  const activeTrades = useMemo(() => getTradesForSymbol(activeSymbol), [activeSymbol]);

  const cotSummary = useMemo(
    () => getLocalCotSeries(activeInstrument.cotCode || "ES1!"),
    [activeInstrument.cotCode]
  );

  const assetNews = useMemo(() => getAssetNews(activeSymbol), [activeSymbol]);

  const smartMoneyPill = useMemo(() => {
    const buys = activeTrades.filter((t) => t.transactionType === "BUY");
    const sells = activeTrades.filter((t) => t.transactionType === "SELL");
    if (buys.some((t) => t.isCluster)) {
      return { label: "Bullish Insider Cluster", tone: "emerald" as const };
    }
    if (buys.length > sells.length) {
      return { label: "Net Insider Buying", tone: "emerald" as const };
    }
    if (sells.length > buys.length) {
      return { label: "Heavy Insider Selling", tone: "rose" as const };
    }
    if (cotSummary.signal === "Bullish Extreme") {
      return { label: "COT Bullish Extreme", tone: "emerald" as const };
    }
    if (cotSummary.signal === "Bearish Extreme") {
      return { label: "COT Speculator Crowding", tone: "rose" as const };
    }
    return { label: "Neutral COT", tone: "neutral" as const };
  }, [activeTrades, cotSummary.signal]);

  const terminalContext = useMemo<TerminalContextSnapshot>(() => {
    const dcf = valuation.models.find((m) => m.id === "dcf")?.fairValue;
    const eva = valuation.models.find((m) => m.id === "eva")?.fairValue;
    const lynch = valuation.models.find((m) => m.id === "peter_lynch")?.fairValue;
    const evSales = valuation.models.find((m) => m.id === "ev_sales")?.fairValue;
    const buys = activeTrades.filter((t) => t.transactionType === "BUY");
    const sells = activeTrades.filter((t) => t.transactionType === "SELL");

    return {
      symbol: activeInstrument.symbol,
      name: activeInstrument.name,
      category: activeInstrument.category,
      price: valuation.currentPrice,
      valuation: valuation.isEquity
        ? {
            compositeFairValue: valuation.compositeFairValue,
            mispricingPct: valuation.mispricingPct,
            verdict: valuation.verdict,
            dcfFv: dcf,
            evaFv: eva,
            lynchFv: lynch,
            evSalesFv: evSales,
            currentEvSales: valuation.evSalesBand?.currentEvSales,
            piotroskiScore: valuation.piotroski?.score,
            altmanZ: valuation.altman?.zScore,
            ruleOf40: fundamentals?.latestRuleOf40,
            shareholdersYieldPct: fundamentals?.valueGeneration.shareholdersYieldPct,
          }
        : undefined,
      seasonality: {
        winRate30dPct: seasonal30d.win_rate_pct,
        avgReturn30dPct: seasonal30d.avg_return_pct,
        windowLabel: `${seasonal30d.start_label} → ${seasonal30d.end_label}`,
      },
      pattern: {
        direction: patternSummary.direction,
        bullishProbPct: patternSummary.bullishProbabilityPct,
        robustnessStars: patternSummary.robustnessStars,
        closestMatchLabel: patternSummary.closestMatch.dateRangeLabel,
        avgForwardReturnPct: patternSummary.avgForwardReturnPct,
      },
      mood: {
        mmmScore: moodSummary.currentMmm,
        zone: moodSummary.zone,
        activeDivergence: moodSummary.activeDivergence,
        currentDrawdownPct: moodSummary.drawdown.currentDrawdownPct,
        maxDrawdownPct: moodSummary.drawdown.maxDrawdownPct,
      },
      smartMoney: {
        cotCode: cotSummary.code,
        cotSignal: cotSummary.signal,
        insiderBuysCount: buys.length,
        insiderSellsCount: sells.length,
        hasClusterBuy: buys.some((t) => t.isCluster),
      },
      recentNews: assetNews.slice(0, 3).map((item) => ({
        headline: item.headline,
        impact: item.impact,
      })),
    };
  }, [
    activeInstrument,
    valuation,
    fundamentals,
    seasonal30d,
    patternSummary,
    moodSummary,
    cotSummary,
    activeTrades,
    assetNews,
  ]);

  const isStarred = watchlist.some((w) => w.symbol === activeSymbol);

  const visibleSlots = useMemo(() => {
    if (settings.layoutMode === 1) return [activeSymbol];
    if (settings.layoutMode === 2) {
      return [settings.gridSymbols[0] || activeSymbol, settings.gridSymbols[1] || "TVC:US10Y"];
    }
    return [
      settings.gridSymbols[0] || "NASDAQ:NVDA",
      settings.gridSymbols[1] || "TVC:US10Y",
      settings.gridSymbols[2] || "FX:EURUSD",
      settings.gridSymbols[3] || "BINANCE:BTCUSDT",
    ];
  }, [settings.layoutMode, settings.gridSymbols, activeSymbol]);

  const workspaceTabs: Array<{ id: WorkspaceTab; label: string; shortLabel: string }> = [
    { id: "chart", label: "Chart", shortLabel: "Chart" },
    { id: "valuation", label: "Valuation & Fundamentals", shortLabel: "Valuation" },
    { id: "seasonality", label: "Seasonality & Pattern", shortLabel: "Seasonality" },
    { id: "mood", label: "Mood & Drawdown", shortLabel: "Mood" },
    { id: "smart-money", label: "Smart Money & News", shortLabel: "Smart Money" },
  ];

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#0B0E14] text-slate-100">
      {/* Slim 64px Icon Rail (6 Core Views + Bottom-Pinned Settings) */}
      <LeftIconRail activeView={activeView} onSelectView={setActiveView} />

      {/* Main Content Area Offset by 64px Icon Rail */}
      <div className="pl-16 h-screen flex flex-col min-w-0">
        {/* Compact Top Bar */}
        <header className="h-14 shrink-0 bg-[#0B0E14] border-b border-white/[0.08] px-4 flex items-center justify-between gap-2 overflow-hidden">
          {/* Left: Cmd+K Search + Active Symbol Badge */}
          <div className="flex items-center gap-2 min-w-0 shrink">
            <button
              type="button"
              onClick={() => setCmdkOpen(true)}
              data-testid="cmdk-trigger"
              className="flex items-center justify-between gap-2 w-[145px] xl:w-[195px] rounded-lg bg-[#12161F] hover:bg-[#171C28] border border-white/[0.08] px-3 py-1.5 text-xs text-slate-400 transition cursor-pointer shrink-0"
            >
              <span className="flex items-center gap-1.5 truncate">
                <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="truncate">Search symbol...</span>
              </span>
              <kbd className="font-mono-num text-[10px] text-slate-500">⌘K</kbd>
            </button>

            <div
              data-testid="active-symbol-badge"
              className="hidden sm:flex items-center gap-1.5 rounded-lg bg-[#12161F] border border-white/[0.08] px-2.5 py-1 text-xs min-w-0"
            >
              <span className="font-mono-num font-semibold text-white truncate max-w-[115px] xl:max-w-[150px]">
                {activeInstrument.symbol}
              </span>
              <button
                type="button"
                onClick={() =>
                  handleToggleStar(
                    activeInstrument.symbol,
                    activeInstrument.name,
                    activeInstrument.category
                  )
                }
                aria-label={isStarred ? "Unstar symbol" : "Star symbol"}
                data-testid="active-symbol-star-btn"
                className={`p-0.5 rounded transition cursor-pointer shrink-0 ${
                  isStarred ? "text-[#3B82F6]" : "text-slate-500 hover:text-white"
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${isStarred ? "fill-current" : ""}`} />
              </button>
              <button
                type="button"
                onClick={() => setNotesOpen(true)}
                title="Local research notes"
                data-testid="open-notes-btn"
                className={`p-0.5 rounded transition cursor-pointer shrink-0 ${
                  hasNote ? "text-[#10B981]" : "text-slate-500 hover:text-white"
                }`}
              >
                <StickyNote className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Center: 5 Clean Segmented Workspace Tabs */}
          {activeView === "workspace" && (
            <div
              role="tablist"
              aria-label="Asset analytical tabs"
              className="inline-flex items-center rounded-lg bg-[#12161F] border border-white/[0.08] p-0.5 shrink-0"
            >
              {workspaceTabs.map((tab) => (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={workspaceTab === tab.id}
                  type="button"
                  onClick={() => setWorkspaceTab(tab.id)}
                  data-testid={`tab-${tab.id}`}
                  className={`px-2.5 2xl:px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                    workspaceTab === tab.id
                      ? "bg-white/10 text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <span className="hidden 2xl:inline">{tab.label}</span>
                  <span className="2xl:hidden">{tab.shortLabel}</span>
                </button>
              ))}
            </div>
          )}

          {/* Right: 1/2/4 Grid Switcher + Ask AI Analyst */}
          <div className="flex items-center gap-2 shrink-0">
            {activeView === "workspace" && workspaceTab === "chart" && (
              <div
                aria-label="Multi-chart layout toggle"
                className="hidden md:inline-flex items-center rounded-lg bg-[#12161F] border border-white/[0.08] p-0.5"
              >
                {(
                  [
                    { mode: 1 as const, label: "1 Chart", icon: Square },
                    { mode: 2 as const, label: "2 Split", icon: Columns2 },
                    { mode: 4 as const, label: "4 Grid", icon: Grid2x2 },
                  ]
                ).map((item) => {
                  const Icon = item.icon;
                  const active = settings.layoutMode === item.mode;
                  return (
                    <button
                      key={item.mode}
                      type="button"
                      title={item.label}
                      onClick={() => handleSetLayoutMode(item.mode)}
                      data-testid={`grid-mode-${item.mode}`}
                      className={`p-1.5 rounded-md transition cursor-pointer ${
                        active ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => setAiOpen(true)}
              data-testid="ask-ai-analyst-btn"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Ask AI Analyst</span>
              <span className="lg:hidden">AI</span>
              <kbd className="hidden xl:inline font-mono-num text-[10px] text-blue-100/80 ml-0.5">
                ⌘J
              </kbd>
            </button>
          </div>
        </header>

        {/* ================= VIEW 1: WORKSPACE ================= */}
        {activeView === "workspace" && (
          <div className="flex-1 flex flex-col min-h-0">
            {/* Compact Top "At-a-Glance" Strip (4 Clickable Summary Pills) */}
            <div
              data-testid="at-a-glance-strip"
              className="shrink-0 px-4 py-2 bg-[#0B0E14] border-b border-white/[0.06] flex flex-wrap items-center gap-2.5 text-xs"
            >
              <button
                type="button"
                onClick={() => setWorkspaceTab("valuation")}
                data-testid="pill-fair-value"
                className="inline-flex items-center gap-2 rounded-full bg-[#12161F] hover:bg-[#171C28] border border-white/[0.08] px-3 py-1 transition cursor-pointer"
              >
                <span className="text-slate-400">Fair Value</span>
                {valuation.isEquity && valuation.compositeFairValue !== null ? (
                  <>
                    <span
                      data-testid="pill-fair-value-amount"
                      className="font-mono-num font-semibold text-white"
                    >
                      ${valuation.compositeFairValue.toFixed(2)}
                    </span>
                    <span
                      className={`font-mono-num font-medium ${
                        (valuation.mispricingPct ?? 0) >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                      }`}
                    >
                      {formatSignedPct(valuation.mispricingPct, 1)}
                    </span>
                  </>
                ) : (
                  <span className="font-medium text-slate-300 capitalize">
                    {activeInstrument.category}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setWorkspaceTab("seasonality")}
                data-testid="pill-seasonality"
                className="inline-flex items-center gap-2 rounded-full bg-[#12161F] hover:bg-[#171C28] border border-white/[0.08] px-3 py-1 transition cursor-pointer"
              >
                <span className="text-slate-400">30D Seasonality</span>
                <span
                  className={`font-mono-num font-semibold ${
                    seasonal30d.win_rate_pct >= 65 ? "text-[#10B981]" : "text-white"
                  }`}
                >
                  {seasonal30d.win_rate_pct.toFixed(0)}% Win
                </span>
                <span className="font-mono-num text-slate-400">
                  ({formatSignedPct(seasonal30d.avg_return_pct)})
                </span>
              </button>

              <button
                type="button"
                onClick={() => setWorkspaceTab("mood")}
                data-testid="pill-market-mood"
                className="inline-flex items-center gap-2 rounded-full bg-[#12161F] hover:bg-[#171C28] border border-white/[0.08] px-3 py-1 transition cursor-pointer"
              >
                <span className="text-slate-400">Market Mood</span>
                <span
                  className={`font-mono-num font-semibold ${
                    moodSummary.currentMmm <= -50
                      ? "text-[#10B981]"
                      : moodSummary.currentMmm >= 50
                      ? "text-[#F43F5E]"
                      : "text-white"
                  }`}
                >
                  {moodSummary.currentMmm > 0 ? "+" : ""}
                  {moodSummary.currentMmm.toFixed(0)}
                </span>
                <span className="text-slate-400">{moodSummary.zone}</span>
              </button>

              <button
                type="button"
                onClick={() => setWorkspaceTab("smart-money")}
                data-testid="pill-smart-money"
                className="inline-flex items-center gap-2 rounded-full bg-[#12161F] hover:bg-[#171C28] border border-white/[0.08] px-3 py-1 transition cursor-pointer"
              >
                <span className="text-slate-400">Smart Money</span>
                <span
                  className={`font-medium ${
                    smartMoneyPill.tone === "emerald"
                      ? "text-[#10B981]"
                      : smartMoneyPill.tone === "rose"
                      ? "text-[#F43F5E]"
                      : "text-slate-200"
                  }`}
                >
                  {smartMoneyPill.label}
                </span>
              </button>

              {activeInstrument.isEquity && workspaceTab === "chart" && (
                <button
                  type="button"
                  onClick={() => setShowInsiderOverlay((v) => !v)}
                  data-testid="toggle-insider-overlay"
                  className={`ml-auto inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition cursor-pointer ${
                    showInsiderOverlay
                      ? "bg-[#3B82F6]/15 border-[#3B82F6]/50 text-[#3B82F6]"
                      : "bg-[#12161F] hover:bg-[#171C28] border-white/[0.08] text-slate-300"
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                  <span>Insider Markers</span>
                  <span className="font-mono-num text-[11px] text-slate-400">
                    ({activeTrades.length})
                  </span>
                </button>
              )}
            </div>

            {/* Active Workspace Tab */}
            {workspaceTab === "chart" ? (
              <main
                data-testid="chart-workspace"
                className="flex-1 min-h-0 p-2 bg-[#0B0E14] flex flex-col gap-2"
              >
                {showInsiderOverlay && activeInstrument.isEquity && (
                  <div
                    data-testid="workspace-insider-overlay-strip"
                    className="shrink-0 rounded-xl bg-[#12161F] border border-white/[0.08] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white">
                        Insider Buy/Sell Markers ({activeInstrument.ticker})
                      </span>
                      <span className="text-slate-400">
                        Open-market SEC Form 4 &amp; Congress disclosures
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {activeTrades.length === 0 ? (
                        <span className="text-slate-400">
                          No recent open-market insider disclosures for {activeInstrument.ticker}.
                        </span>
                      ) : (
                        activeTrades.slice(0, 5).map((trade) => {
                          const isBuy = trade.transactionType === "BUY";
                          return (
                            <span
                              key={trade.id}
                              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono-num ${
                                isBuy
                                  ? "bg-[#10B981]/10 border-[#10B981]/30 text-[#10B981]"
                                  : "bg-[#F43F5E]/10 border-[#F43F5E]/30 text-[#F43F5E]"
                              }`}
                            >
                              <span className="font-semibold">{isBuy ? "▲ BUY" : "▼ SELL"}</span>
                              <span className="text-slate-200 font-sans">{trade.personName}</span>
                              <span>{formatCompactUsd(trade.valueUsd)}</span>
                              <span className="text-slate-400">({trade.tradeDate})</span>
                            </span>
                          );
                        })
                      )}
                      <button
                        type="button"
                        onClick={() => setWorkspaceTab("smart-money")}
                        className="rounded-md bg-white/[0.06] hover:bg-white/10 px-2.5 py-1 text-slate-200 transition cursor-pointer"
                      >
                        Full Timeline →
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex-1 min-h-0">
                  {settings.layoutMode === 1 ? (
                    <div className="w-full h-full rounded-xl overflow-hidden border border-white/[0.08]">
                      <TradingViewAdvancedChart symbol={visibleSlots[0]} />
                    </div>
                  ) : (
                    <div
                      className={`w-full h-full grid gap-2 ${
                        settings.layoutMode === 2
                          ? "grid-cols-1 lg:grid-cols-2"
                          : "grid-cols-1 md:grid-cols-2 grid-rows-2"
                      }`}
                    >
                      {visibleSlots.map((slotSymbol, idx) => {
                        const isFocused = focusedSlot === idx;
                        return (
                          <div
                            key={`${idx}-${slotSymbol}`}
                            onClick={() => {
                              setFocusedSlot(idx);
                              if (slotSymbol !== activeSymbol) {
                                localDb
                                  .saveSettings({ activeSymbol: slotSymbol })
                                  .then(setSettings);
                              }
                            }}
                            data-testid={`chart-slot-${idx}`}
                            className={`rounded-xl overflow-hidden flex flex-col border transition ${
                              isFocused ? "border-[#3B82F6]/60" : "border-white/[0.08]"
                            }`}
                          >
                            <div className="h-8 px-3 bg-[#12161F] border-b border-white/[0.08] flex items-center justify-between text-xs cursor-pointer">
                              <span className="font-mono-num font-semibold text-white">
                                {slotSymbol}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {isFocused ? "Active" : `Pane ${idx + 1}`}
                              </span>
                            </div>
                            <div className="flex-1 min-h-0">
                              <TradingViewAdvancedChart symbol={slotSymbol} compact />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </main>
            ) : (
              <main className="flex-1 overflow-y-auto terminal-scroll p-6">
                <div className="max-w-[1320px] mx-auto">
                  {workspaceTab === "valuation" && (
                    <ValuationQualityTab
                      instrument={activeInstrument}
                      valuation={valuation}
                      override={valOverride}
                      onUpdateOverride={handleUpdateValuationOverride}
                      onResetOverride={handleResetValuationOverride}
                      onOpenEarnings={handleOpenEarningsForSymbol}
                    />
                  )}
                  {workspaceTab === "seasonality" && (
                    <SeasonalityTab instrument={activeInstrument} />
                  )}
                  {workspaceTab === "mood" && (
                    <MoodDrawdownTab instrument={activeInstrument} />
                  )}
                  {workspaceTab === "smart-money" && (
                    <SmartMoneyView
                      activeInstrument={activeInstrument}
                      settings={settings}
                      onJumpToSymbol={(sym) => handleSelectSymbol(sym, "chart")}
                    />
                  )}
                </div>
              </main>
            )}
          </div>
        )}

        {/* ================= VIEW 2: MULTI-MODE SCREENERS ================= */}
        {activeView === "screener" && (
          <main className="flex-1 overflow-y-auto terminal-scroll p-6">
            <div className="max-w-[1320px] mx-auto">
              <ScreenerView onSelectSymbol={(sym, tab) => handleSelectSymbol(sym, tab)} />
            </div>
          </main>
        )}

        {/* ================= VIEW 3: MACRO (SECTOR MAP & INDEX RANKINGS) ================= */}
        {activeView === "macro" && (
          <main className="flex-1 overflow-y-auto terminal-scroll p-6">
            <div className="max-w-[1320px] mx-auto">
              <MacroView onJumpToSymbol={(sym) => handleSelectSymbol(sym, "chart")} />
            </div>
          </main>
        )}

        {/* ================= VIEW 4: CALENDAR (EARNINGS, DIVIDENDS, POLYMARKET) ================= */}
        {activeView === "calendar" && (
          <main className="flex-1 overflow-y-auto terminal-scroll p-6">
            <div className="max-w-[1320px] mx-auto">
              <CalendarView
                watchlist={watchlist}
                initialSymbol={calendarFocusSymbol}
                onJumpToSymbol={(sym) => handleSelectSymbol(sym, "chart")}
              />
            </div>
          </main>
        )}

        {/* ================= VIEW 5: GLOBAL SMART MONEY ================= */}
        {activeView === "smart-money" && (
          <main className="flex-1 overflow-y-auto terminal-scroll p-6">
            <div className="max-w-[1320px] mx-auto space-y-6">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-white">Smart Money</h1>
                <p className="mt-1 text-sm text-slate-400">
                  CFTC Commitment of Traders positioning, SEC Form 4 cluster buys, US Congress
                  disclosures, and grounded AI news impact.
                </p>
              </div>
              <SmartMoneyView
                settings={settings}
                onJumpToSymbol={(sym) => handleSelectSymbol(sym, "chart")}
              />
            </div>
          </main>
        )}

        {/* ================= VIEW 6: WATCHLIST ================= */}
        {activeView === "watchlist" && (
          <main className="flex-1 overflow-y-auto terminal-scroll p-6">
            <div className="max-w-[1320px] mx-auto">
              <WatchlistView
                watchlist={watchlist}
                onToggleStar={handleToggleStar}
                onJumpToSymbol={(sym, tab) => handleSelectSymbol(sym, tab)}
              />
            </div>
          </main>
        )}

        {/* ================= SETTINGS ================= */}
        {activeView === "settings" && (
          <main className="flex-1 overflow-y-auto terminal-scroll p-6">
            <div className="max-w-[1320px] mx-auto">
              <SettingsView settings={settings} onSave={setSettings} />
            </div>
          </main>
        )}
      </div>

      {/* Global Overlays */}
      <CommandPalette
        open={cmdkOpen}
        activeSymbol={activeSymbol}
        watchlist={watchlist}
        onClose={() => setCmdkOpen(false)}
        onSelectSymbol={(sym) => handleSelectSymbol(sym)}
        onToggleStar={handleToggleStar}
      />

      <AiAnalystDrawer
        symbol={activeSymbol}
        open={aiOpen}
        settings={settings}
        terminalContext={terminalContext}
        onOpenSettings={() => {
          setAiOpen(false);
          setActiveView("settings");
        }}
        onClose={() => setAiOpen(false)}
      />

      <NotesDrawer
        symbol={activeSymbol}
        open={notesOpen}
        onClose={() => setNotesOpen(false)}
        onNoteUpdated={setHasNote}
      />
    </div>
  );
}
