"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Search, Star, X } from "lucide-react";
import type { WatchlistEntry } from "@/lib/db";
import {
  ALL_INSTRUMENTS,
  MARKET_CATEGORIES,
  type MarketCategoryId,
  resolveInstrument,
} from "@/lib/markets";

type PaletteTab = "all" | "watchlist" | MarketCategoryId;

interface CommandPaletteProps {
  open: boolean;
  activeSymbol: string;
  watchlist: WatchlistEntry[];
  onClose: () => void;
  onSelectSymbol: (symbol: string) => void;
  onToggleStar: (symbol: string, label?: string, category?: string) => void;
}

export function CommandPalette({
  open,
  activeSymbol,
  watchlist,
  onClose,
  onSelectSymbol,
  onToggleStar,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<PaletteTab>("all");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setTab("all");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const starredSet = useMemo(() => new Set(watchlist.map((w) => w.symbol)), [watchlist]);

  const customParsed = useMemo(() => {
    const trimmed = query.trim().toUpperCase().replace(/\s+/g, "");
    if (!trimmed) return null;
    const exactMatch = ALL_INSTRUMENTS.some(
      (i) => i.symbol === trimmed || i.ticker === trimmed
    );
    if (exactMatch) return null;
    return resolveInstrument(trimmed);
  }, [query]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base =
      tab === "watchlist"
        ? watchlist.map((w) => resolveInstrument(w.symbol))
        : tab === "all"
        ? ALL_INSTRUMENTS
        : MARKET_CATEGORIES.find((c) => c.id === tab)?.instruments ?? [];

    const filtered = q
      ? base.filter(
          (i) =>
            i.symbol.toLowerCase().includes(q) ||
            i.ticker.toLowerCase().includes(q) ||
            i.name.toLowerCase().includes(q) ||
            i.exchange.toLowerCase().includes(q) ||
            i.category.toLowerCase().includes(q)
        )
      : base;

    return customParsed ? [customParsed, ...filtered] : filtered;
  }, [query, tab, watchlist, customParsed]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, tab]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => Math.min(prev + 1, Math.max(items.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === "Enter" && items[selectedIndex]) {
      e.preventDefault();
      onSelectSymbol(items[selectedIndex].symbol);
      onClose();
    }
  };

  const tabs: Array<{ id: PaletteTab; label: string }> = [
    { id: "all", label: "All" },
    { id: "watchlist", label: "Starred" },
    ...MARKET_CATEGORIES.map((c) => ({ id: c.id as PaletteTab, label: c.shortLabel })),
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global Symbol Search"
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] bg-black/65 backdrop-blur-sm px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl bg-[#12161F] border border-white/[0.08] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Free-text Input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.08]">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type any TradingView symbol (e.g. MIL:UCG, CME:6E1!, TVC:US10Y)..."
            data-testid="cmdk-search-input"
            className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 rounded text-slate-500 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 6 Market Category Tabs + All/Starred */}
        <div className="px-3 py-2 border-b border-white/[0.08] flex flex-wrap gap-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                tab === t.id
                  ? "bg-white/10 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Results */}
        <div className="max-h-[380px] overflow-y-auto terminal-scroll divide-y divide-white/[0.06]">
          {items.map((inst, idx) => {
            const isSelected = idx === selectedIndex;
            const isCustom = customParsed?.symbol === inst.symbol && idx === 0;
            const starred = starredSet.has(inst.symbol);
            return (
              <div
                key={`${inst.symbol}-${idx}`}
                onMouseEnter={() => setSelectedIndex(idx)}
                className={`flex items-center justify-between gap-3 px-4 py-3 transition ${
                  isSelected ? "bg-white/[0.06]" : "hover:bg-white/[0.03]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectSymbol(inst.symbol);
                    onClose();
                  }}
                  data-testid={isCustom ? "cmdk-custom-symbol-action" : `cmdk-item-${inst.symbol}`}
                  className="flex-1 flex items-center justify-between gap-3 text-left min-w-0 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-sm font-semibold text-white">
                        {inst.symbol}
                      </span>
                      {isCustom && (
                        <span className="rounded bg-[#3B82F6]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#3B82F6]">
                          Load Custom Symbol
                        </span>
                      )}
                      {inst.symbol === activeSymbol && (
                        <span className="text-[10px] text-[#10B981]">Active</span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400 truncate mt-0.5">
                      {inst.name} · {inst.category}
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleStar(inst.symbol, inst.name, inst.category);
                  }}
                  aria-label={starred ? `Remove ${inst.symbol} from watchlist` : `Star ${inst.symbol}`}
                  data-testid={`cmdk-star-${inst.symbol}`}
                  className={`p-1.5 rounded-lg transition cursor-pointer ${
                    starred ? "text-[#3B82F6]" : "text-slate-500 hover:text-white"
                  }`}
                >
                  <Star className={`w-4 h-4 ${starred ? "fill-current" : ""}`} />
                </button>
              </div>
            );
          })}
        </div>

        <div className="px-4 py-2 border-t border-white/[0.08] text-[11px] text-slate-500 flex items-center justify-between">
          <span>Supports any TradingView EXCHANGE:SYMBOL format</span>
          <span>↑↓ Navigate · Enter Load</span>
        </div>
      </div>
    </div>
  );
}
