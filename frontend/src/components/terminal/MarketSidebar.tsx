"use client";

import React, { useState } from "react";
import {
  Bitcoin,
  CandlestickChart,
  ChevronLeft,
  ChevronRight,
  Coins,
  Globe,
  Landmark,
  Star,
  TrendingUp,
} from "lucide-react";
import { ForecasterLogo } from "@/components/ForecasterLogo";
import type { WatchlistEntry } from "@/lib/db";
import { MARKET_CATEGORIES, type MarketCategoryId, resolveInstrument } from "@/lib/markets";

type SidebarTab = "watchlist" | MarketCategoryId;

interface MarketSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  activeSymbol: string;
  watchlist: WatchlistEntry[];
  onSelectSymbol: (symbol: string) => void;
  onToggleStar: (symbol: string, label?: string, category?: string) => void;
}

const CATEGORY_ICONS: Record<SidebarTab, React.ComponentType<{ className?: string }>> = {
  watchlist: Star,
  stocks: TrendingUp,
  indices: Globe,
  bonds: Landmark,
  forex: Coins,
  crypto: Bitcoin,
  futures: CandlestickChart,
};

export function MarketSidebar({
  collapsed,
  onToggleCollapse,
  activeSymbol,
  watchlist,
  onSelectSymbol,
  onToggleStar,
}: MarketSidebarProps) {
  const [activeCat, setActiveCat] = useState<SidebarTab>("stocks");

  const starredSet = new Set(watchlist.map((w) => w.symbol));

  const tabs: Array<{ id: SidebarTab; label: string }> = [
    { id: "watchlist", label: "Starred" },
    ...MARKET_CATEGORIES.map((c) => ({ id: c.id as SidebarTab, label: c.shortLabel })),
  ];

  const currentItems =
    activeCat === "watchlist"
      ? watchlist.map((w) => resolveInstrument(w.symbol))
      : MARKET_CATEGORIES.find((c) => c.id === activeCat)?.instruments ?? [];

  if (collapsed) {
    return (
      <aside
        aria-label="Market Categories Rail"
        data-testid="market-sidebar-rail"
        className="w-14 shrink-0 bg-[#12161F] border-r border-white/[0.08] flex flex-col items-center justify-between py-3"
      >
        <div className="flex flex-col items-center gap-3">
          <ForecasterLogo dark iconOnly />
          <div className="w-7 h-px bg-white/[0.08]" />
          {tabs.map((tab) => {
            const Icon = CATEGORY_ICONS[tab.id];
            const active = activeCat === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                title={tab.label}
                onClick={() => {
                  setActiveCat(tab.id);
                  onToggleCollapse();
                }}
                className={`w-9 h-9 rounded-lg flex items-center justify-center transition cursor-pointer ${
                  active
                    ? "bg-white/[0.09] text-[#3B82F6]"
                    : "text-slate-400 hover:text-white hover:bg-white/[0.04]"
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label="Expand market sidebar"
          className="w-9 h-9 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.05] flex items-center justify-center cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="All-Asset Market Switcher"
      data-testid="market-sidebar"
      className="w-[260px] shrink-0 bg-[#12161F] border-r border-white/[0.08] flex flex-col h-screen"
    >
      {/* Top Brand + Collapse */}
      <div className="h-14 px-4 border-b border-white/[0.08] flex items-center justify-between">
        <ForecasterLogo dark compact />
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label="Collapse sidebar"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.05] cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Market Category Tabs (Watchlist + 6 Global Asset Classes) */}
      <div className="p-3 border-b border-white/[0.08]">
        <div className="grid grid-cols-2 gap-1">
          {tabs.map((tab) => {
            const Icon = CATEGORY_ICONS[tab.id];
            const active = activeCat === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCat(tab.id)}
                data-testid={`sidebar-cat-${tab.id}`}
                className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                  active
                    ? "bg-[#3B82F6]/15 text-white"
                    : "text-slate-400 hover:text-white hover:bg-white/[0.04]"
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${
                    active ? "text-[#3B82F6]" : "text-slate-500"
                  }`}
                />
                <span className="truncate">{tab.label}</span>
                {tab.id === "watchlist" && (
                  <span className="ml-auto font-mono-num text-[10px] text-slate-500">
                    {watchlist.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Instrument List */}
      <div className="flex-1 overflow-y-auto terminal-scroll p-2 space-y-0.5">
        {currentItems.length === 0 ? (
          <div className="px-3 py-8 text-center text-xs text-slate-500">
            No starred symbols yet. Press ⌘K or click the star on any chart.
          </div>
        ) : (
          currentItems.map((inst) => {
            const selected = inst.symbol === activeSymbol;
            const starred = starredSet.has(inst.symbol);
            return (
              <div
                key={inst.symbol}
                className={`group flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition ${
                  selected
                    ? "bg-white/[0.08] text-white"
                    : "text-slate-300 hover:bg-white/[0.04]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSymbol(inst.symbol)}
                  data-testid={`sidebar-symbol-${inst.symbol}`}
                  className="flex-1 min-w-0 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono-num text-xs font-semibold text-white truncate">
                      {inst.ticker}
                    </span>
                    <span className="text-[10px] text-slate-500 truncate">
                      {inst.exchange}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                    {inst.name}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleStar(inst.symbol, inst.name, inst.category)}
                  aria-label={starred ? `Unstar ${inst.symbol}` : `Star ${inst.symbol}`}
                  className={`p-1 rounded transition cursor-pointer ${
                    starred
                      ? "text-[#3B82F6]"
                      : "text-slate-600 opacity-0 group-hover:opacity-100 hover:text-slate-300"
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 ${starred ? "fill-current" : ""}`} />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Minimal Local SQLite Status */}
      <div className="px-4 py-2.5 border-t border-white/[0.08] text-[11px] text-slate-500 flex items-center justify-between">
        <span>Portable Local Mode</span>
        <span className="text-[#10B981]">SQLite</span>
      </div>
    </aside>
  );
}
