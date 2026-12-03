"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Columns2,
  Grid2x2,
  Search,
  Settings,
  Sparkles,
  Square,
  Star,
  StickyNote,
} from "lucide-react";
import { AiAnalystDrawer } from "@/components/terminal/AiAnalystDrawer";
import { CommandPalette } from "@/components/terminal/CommandPalette";
import { CustomizeModelsDrawer } from "@/components/terminal/CustomizeModelsDrawer";
import { MarketSidebar } from "@/components/terminal/MarketSidebar";
import { NotesDrawer } from "@/components/terminal/NotesDrawer";
import {
  MarketPulseTab,
  SeasonalityCotTab,
  TechnicalsFundamentalsTab,
} from "@/components/terminal/SecondaryTabs";
import { SettingsModal } from "@/components/terminal/SettingsModal";
import { TradingViewAdvancedChart } from "@/components/tradingview/TradingViewAdvancedChart";
import {
  DEFAULT_SETTINGS,
  localDb,
  type AppSettings,
  type LayoutMode,
  type ValuationOverride,
  type WatchlistEntry,
} from "@/lib/db";
import { resolveInstrument } from "@/lib/markets";
import { computeLocalValuation } from "@/lib/quant/valuation";

type WorkspaceTab = "chart" | "technicals" | "seasonality" | "pulse";

export default function PortableTerminalPage() {
  const [hydrated, setHydrated] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("chart");
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [watchlist, setWatchlist] = useState<WatchlistEntry[]>([]);
  const [focusedSlot, setFocusedSlot] = useState<number>(0);

  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [hasNote, setHasNote] = useState(false);
  const [modelsDrawerOpen, setModelsDrawerOpen] = useState(false);

  const [valOverride, setValOverride] = useState<ValuationOverride>({
    enabledModels: ["dcf", "eva", "peter_lynch"],
  });

  // Load persisted SQLite state immediately on startup (zero auth / zero login screens)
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

  // Load per-symbol note badge & valuation overrides from SQLite whenever active symbol changes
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
        savedOverride ?? { enabledModels: ["dcf", "eva", "peter_lynch"] }
      );
    });
    return () => {
      cancelled = true;
    };
  }, [activeSymbol, hydrated]);

  // Keyboard shortcuts: Cmd+K (Symbol Palette), Cmd+J (AI Analyst Drawer)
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
    async (rawSymbol: string) => {
      const resolved = resolveInstrument(rawSymbol);
      const nextGrid = [...settings.gridSymbols];
      const slot = settings.layoutMode === 1 ? 0 : Math.min(focusedSlot, settings.layoutMode - 1);
      nextGrid[slot] = resolved.symbol;
      const next = await localDb.saveSettings({
        activeSymbol: resolved.symbol,
        gridSymbols: nextGrid,
      });
      setSettings(next);
    },
    [settings.gridSymbols, settings.layoutMode, focusedSlot]
  );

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
    const clean: ValuationOverride = { enabledModels: ["dcf", "eva", "peter_lynch"] };
    setValOverride(clean);
    await localDb.saveValuationOverride(activeSymbol, clean);
  }, [activeSymbol]);

  const valuation = useMemo(
    () => computeLocalValuation(activeSymbol, valOverride),
    [activeSymbol, valOverride]
  );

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

  const tabs: Array<{ id: WorkspaceTab; label: string; shortLabel: string }> = [
    { id: "chart", label: "Chart", shortLabel: "Chart" },
    { id: "technicals", label: "Technicals & Fundamentals", shortLabel: "Technicals" },
    { id: "seasonality", label: "Seasonality & COT", shortLabel: "Seasonality" },
    { id: "pulse", label: "Market Pulse", shortLabel: "Pulse" },
  ];

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#0B0E14] text-slate-100 flex">
      {/* Collapsible 6-Category Market Sidebar */}
      <MarketSidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        activeSymbol={activeSymbol}
        watchlist={watchlist}
        onSelectSymbol={handleSelectSymbol}
        onToggleStar={handleToggleStar}
      />

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 h-screen">
        {/* Compact Calm Top Bar */}
        <header className="h-14 shrink-0 bg-[#0B0E14] border-b border-white/[0.08] px-4 flex items-center justify-between gap-2 overflow-hidden">
          {/* Left: Cmd+K Search + Active Symbol + Star + Notes */}
          <div className="flex items-center gap-2 min-w-0 shrink">
            <button
              type="button"
              onClick={() => setCmdkOpen(true)}
              data-testid="cmdk-trigger"
              className="flex items-center justify-between gap-2 w-[140px] xl:w-[190px] rounded-lg bg-[#12161F] hover:bg-[#171C28] border border-white/[0.08] px-2.5 py-1.5 text-xs text-slate-400 transition cursor-pointer shrink-0"
            >
              <span className="flex items-center gap-1.5 truncate">
                <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="truncate">Search...</span>
              </span>
              <kbd className="font-mono-num text-[10px] text-slate-500">⌘K</kbd>
            </button>

            <div
              data-testid="active-symbol-badge"
              className="hidden sm:flex items-center gap-1 rounded-lg bg-[#12161F] border border-white/[0.08] px-2.5 py-1 text-xs min-w-0"
            >
              <span className="font-mono-num font-semibold text-white truncate max-w-[110px] xl:max-w-[150px]">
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
                aria-label={isStarred ? "Remove from watchlist" : "Star to watchlist"}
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
                className={`p-0.5 rounded transition cursor-pointer relative shrink-0 ${
                  hasNote ? "text-[#10B981]" : "text-slate-500 hover:text-white"
                }`}
              >
                <StickyNote className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Center: Top Segmented Control */}
          <div
            role="tablist"
            aria-label="Workspace views"
            className="inline-flex items-center rounded-lg bg-[#12161F] border border-white/[0.08] p-0.5 shrink-0"
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                role="tab"
                aria-selected={activeTab === tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                data-testid={`tab-${tab.id}`}
                className={`px-2.5 xl:px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  activeTab === tab.id
                    ? "bg-white/10 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <span className="hidden 2xl:inline">{tab.label}</span>
                <span className="2xl:hidden">{tab.shortLabel}</span>
              </button>
            ))}
          </div>

          {/* Right: Multi-Chart Grid Toggle (1 / 2 / 4) + Ask AI Analyst + Settings */}
          <div className="flex items-center gap-2 shrink-0">
            {activeTab === "chart" && (
              <div
                aria-label="Multi-chart layout toggle"
                className="hidden sm:inline-flex items-center rounded-lg bg-[#12161F] border border-white/[0.08] p-0.5"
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
              <span className="hidden xl:inline">Ask AI Analyst</span>
              <span className="xl:hidden">AI</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Local settings"
              data-testid="open-settings-btn"
              className="p-2 rounded-lg bg-[#12161F] hover:bg-white/[0.08] border border-white/[0.08] text-slate-400 hover:text-white transition cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        {activeTab === "chart" ? (
          <main
            data-testid="chart-workspace"
            className="flex-1 min-h-0 p-2 bg-[#0B0E14]"
          >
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
                          {isFocused ? "Active Slot" : `Pane ${idx + 1}`}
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
          </main>
        ) : (
          <main className="flex-1 overflow-y-auto terminal-scroll p-6">
            <div className="max-w-[1360px] mx-auto">
              {activeTab === "technicals" && (
                <TechnicalsFundamentalsTab
                  instrument={activeInstrument}
                  valuation={valuation}
                  onOpenFairValueDrawer={() => setModelsDrawerOpen(true)}
                />
              )}
              {activeTab === "seasonality" && (
                <SeasonalityCotTab instrument={activeInstrument} />
              )}
              {activeTab === "pulse" && <MarketPulseTab />}
            </div>
          </main>
        )}
      </div>

      {/* Modals & Collapsible Slide-Over Drawers */}
      <CommandPalette
        open={cmdkOpen}
        activeSymbol={activeSymbol}
        watchlist={watchlist}
        onClose={() => setCmdkOpen(false)}
        onSelectSymbol={handleSelectSymbol}
        onToggleStar={handleToggleStar}
      />

      <AiAnalystDrawer
        symbol={activeSymbol}
        open={aiOpen}
        settings={settings}
        onOpenSettings={() => {
          setAiOpen(false);
          setSettingsOpen(true);
        }}
        onClose={() => setAiOpen(false)}
      />

      <CustomizeModelsDrawer
        open={modelsDrawerOpen}
        valuation={valuation}
        override={valOverride}
        onUpdateOverride={handleUpdateValuationOverride}
        onResetOverrides={handleResetValuationOverride}
        onClose={() => setModelsDrawerOpen(false)}
      />

      <NotesDrawer
        symbol={activeSymbol}
        open={notesOpen}
        onClose={() => setNotesOpen(false)}
        onNoteUpdated={setHasNote}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onSave={setSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
