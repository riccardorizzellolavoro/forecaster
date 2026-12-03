"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import type { InstrumentSummary } from "@/lib/types";
import { formatPrice, formatSignedPct } from "@/lib/utils";

interface TickerSearchModalProps {
  open: boolean;
  instruments: InstrumentSummary[];
  activeTicker: string;
  onClose: () => void;
  onSelectTicker: (ticker: string) => void;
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
      aria-label="Search Tickers"
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] bg-black/65 backdrop-blur-sm px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl bg-[#12161F] border border-white/[0.08] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.08]">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ticker or company (AAPL, NVDA, GC=F...)"
            data-testid="cmdk-search-input"
            className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1 rounded text-slate-500 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[380px] overflow-y-auto terminal-scroll divide-y divide-white/[0.06]">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No matching tickers for &ldquo;{query}&rdquo;
            </div>
          ) : (
            filtered.map((inst, idx) => {
              const isSelected = idx === selectedIndex;
              const isActive = inst.ticker === activeTicker;
              return (
                <button
                  key={inst.ticker}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    onSelectTicker(inst.ticker);
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between gap-4 px-4 py-3 text-left transition cursor-pointer ${
                    isSelected ? "bg-white/[0.06]" : "hover:bg-white/[0.04]"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-sm font-semibold text-white">
                        {inst.ticker}
                      </span>
                      <span className="text-sm text-slate-400 truncate">{inst.name}</span>
                      {isActive && (
                        <span className="text-[10px] font-medium text-[#3B82F6]">Active</span>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-mono-num text-sm font-medium text-white mr-2.5">
                      {formatPrice(inst.price, inst.asset_class)}
                    </span>
                    <span
                      className={`font-mono-num text-xs font-medium ${
                        inst.change_1d_pct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                      }`}
                    >
                      {formatSignedPct(inst.change_1d_pct)}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
