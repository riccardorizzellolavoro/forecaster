"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Search, TrendingUp, X, ArrowRight } from "lucide-react";
import type { InstrumentSummary } from "@/lib/types";
import { formatPrice, formatSignedPct } from "@/lib/utils";

interface TickerSearchModalProps {
  open: boolean;
  instruments: InstrumentSummary[];
  activeTicker: string;
  onClose: () => void;
  onSelectTicker: (ticker: string, target?: "overview" | "valuation" | "seasonality") => void;
}

export function TickerSearchModal({
  open,
  instruments,
  activeTicker,
  onClose,
  onSelectTicker,
}: TickerSearchModalProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return instruments;
    return instruments.filter(
      (i) =>
        i.ticker.toLowerCase().includes(q) ||
        i.name.toLowerCase().includes(q) ||
        i.sector.toLowerCase().includes(q) ||
        i.asset_class.toLowerCase().includes(q)
    );
  }, [instruments, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => Math.min(prev + 1, Math.max(filtered.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === "Enter" && filtered[selectedIndex]) {
      e.preventDefault();
      onSelectTicker(filtered[selectedIndex].ticker);
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global Ticker Search"
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] bg-black/75 backdrop-blur-sm px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-[#0F1624] border border-slate-700 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-800">
          <Search className="w-4 h-4 text-[#5C9CE6] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to ticker, asset class, or sector (AAPL, NVDA, EURUSD, BTCUSD, GC=F...)"
            data-testid="cmdk-search-input"
            className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center rounded bg-slate-800 border border-slate-700 px-1.5 py-0.5 text-[10px] font-mono-num text-slate-400">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close ticker search"
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[420px] overflow-y-auto terminal-scroll divide-y divide-slate-800/70">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              No matching instruments for &ldquo;{query}&rdquo;
            </div>
          ) : (
            filtered.map((inst, idx) => {
              const isSelected = idx === selectedIndex;
              const isActive = inst.ticker === activeTicker;
              return (
                <div
                  key={inst.ticker}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    onSelectTicker(inst.ticker);
                    onClose();
                  }}
                  className={`flex items-center justify-between gap-4 px-4 py-3 cursor-pointer transition ${
                    isSelected ? "bg-[#172339]" : "hover:bg-[#131C2F]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-16 shrink-0 font-mono-num text-xs font-extrabold text-white bg-slate-900 border border-slate-700/80 rounded-lg py-1.5 text-center">
                      {inst.ticker}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white truncate">
                          {inst.name}
                        </span>
                        {isActive && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#5C9CE6]/20 text-[#7CB5F5]">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                        <span className="uppercase">{inst.asset_class}</span>
                        <span>•</span>
                        <span>{inst.sector}</span>
                        <span>•</span>
                        <span>{inst.exchange}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <div className="font-mono-num text-sm font-bold text-white">
                        {formatPrice(inst.price, inst.asset_class)}
                      </div>
                      <div
                        className={`font-mono-num text-[11px] font-semibold ${
                          inst.change_1d_pct >= 0 ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {formatSignedPct(inst.change_1d_pct)}
                      </div>
                    </div>

                    <div className="hidden sm:flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectTicker(inst.ticker, "valuation");
                          onClose();
                        }}
                        className="rounded-md bg-slate-800 hover:bg-[#5C9CE6] text-[10px] font-bold text-slate-200 hover:text-white px-2 py-1 transition cursor-pointer"
                      >
                        Val
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectTicker(inst.ticker, "seasonality");
                          onClose();
                        }}
                        className="rounded-md bg-slate-800 hover:bg-emerald-600 text-[10px] font-bold text-slate-200 hover:text-white px-2 py-1 transition cursor-pointer"
                      >
                        Seas
                      </button>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2.5 bg-[#090D16] border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-[#5C9CE6]" />
            All 6 core tickers + screener universe ready out-of-the-box
          </span>
          <span>↑↓ Navigate • Enter Open</span>
        </div>
      </div>
    </div>
  );
}
