"use client";

import React, { useMemo, useState } from "react";
import { Newspaper, Plus, Radar, Star } from "lucide-react";
import type { WatchlistEntry } from "@/lib/db";
import { MARKET_CATEGORIES, resolveInstrument } from "@/lib/markets";
import { computeMoodAndDrawdown } from "@/lib/quant/moodDrawdown";
import { getLatestNewsImpact } from "@/lib/quant/news";
import { getTradesForSymbol } from "@/lib/quant/smartMoney";
import { computeLocalValuation } from "@/lib/quant/valuation";
import { formatPrice, formatSignedPct } from "@/lib/utils";

interface WatchlistViewProps {
  watchlist: WatchlistEntry[];
  onToggleStar: (symbol: string, label?: string, category?: string) => void;
  onJumpToSymbol: (
    symbol: string,
    tab?: "chart" | "valuation" | "mood" | "smart-money"
  ) => void;
}

export function WatchlistView({
  watchlist,
  onToggleStar,
  onJumpToSymbol,
}: WatchlistViewProps) {
  const [customInput, setCustomInput] = useState("");
  const starredSet = useMemo(() => new Set(watchlist.map((w) => w.symbol)), [watchlist]);

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customInput.trim();
    if (!cleaned) return;
    const inst = resolveInstrument(cleaned);
    if (!starredSet.has(inst.symbol)) {
      onToggleStar(inst.symbol, inst.name, inst.category);
    }
    setCustomInput("");
  };

  // Enrich starred items with quick-glance Fair Value, MMM gauge score, News alert & Insider flag
  const groupedStarred = useMemo(() => {
    const groups = new Map<
      string,
      Array<{
        inst: ReturnType<typeof resolveInstrument>;
        upsidePct: number | null;
        mmmScore: number;
        newsImpact: "Bullish" | "Neutral" | "Bearish";
        hasInsiderBuy: boolean;
      }>
    >();

    for (const cat of MARKET_CATEGORIES) groups.set(cat.id, []);

    for (const item of watchlist) {
      const inst = resolveInstrument(item.symbol);
      const val = inst.isEquity ? computeLocalValuation(inst.symbol) : null;
      const mood = computeMoodAndDrawdown(inst.symbol);
      const newsImpact = getLatestNewsImpact(inst.symbol);
      const hasInsiderBuy = getTradesForSymbol(inst.symbol).some(
        (t) => t.transactionType === "BUY"
      );

      const list = groups.get(inst.category) ?? [];
      list.push({
        inst,
        upsidePct: val?.mispricingPct ?? null,
        mmmScore: mood.currentMmm,
        newsImpact,
        hasInsiderBuy,
      });
      groups.set(inst.category, list);
    }

    return MARKET_CATEGORIES.map((cat) => ({
      ...cat,
      starredItems: groups.get(cat.id) ?? [],
    }));
  }, [watchlist]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Watchlist</h1>
          <p className="mt-1 text-sm text-slate-400">
            Stored locally in <code className="font-mono-num text-slate-300">./data/forecaster.db</code>{" "}
            with live Fair Value, Market Mood, AI news impact, and insider flags.
          </p>
        </div>

        <form onSubmit={handleAddCustom} className="flex items-center gap-2">
          <input
            type="text"
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            placeholder="Add symbol (e.g. MIL:UCG, CME:6E1!)"
            data-testid="watchlist-add-input"
            className="w-60 rounded-lg bg-[#12161F] border border-white/[0.08] px-3 py-2 font-mono-num text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#3B82F6]"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </form>
      </div>

      {/* Starred Watchlist Grouped by 6 Asset Classes */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {groupedStarred.map((group) => (
          <div
            key={group.id}
            className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">{group.label}</h2>
              <span className="font-mono-num text-xs text-slate-500">
                {group.starredItems.length} pinned
              </span>
            </div>

            {group.starredItems.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                No starred {group.shortLabel.toLowerCase()} yet.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {group.starredItems.map(
                  ({ inst, upsidePct, mmmScore, newsImpact, hasInsiderBuy }) => (
                    <div
                      key={inst.symbol}
                      className="py-3.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => onJumpToSymbol(inst.symbol, "chart")}
                        className="text-left min-w-0 flex-1 cursor-pointer group"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num text-sm font-semibold text-white group-hover:text-[#3B82F6] transition truncate">
                            {inst.symbol}
                          </span>
                          <span className="font-mono-num text-xs text-slate-300">
                            {formatPrice(inst.seedPrice, inst.category)}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 truncate mt-0.5">{inst.name}</div>
                      </button>

                      {/* Quick-Glance Pills: Fair Value, MMM Gauge, News Alert, Insider Flag */}
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {upsidePct !== null && (
                          <button
                            type="button"
                            onClick={() => onJumpToSymbol(inst.symbol, "valuation")}
                            title="Open Fair Value"
                            className={`rounded-full px-2 py-0.5 font-mono-num text-[11px] font-medium cursor-pointer ${
                              upsidePct >= 0
                                ? "bg-[#10B981]/15 text-[#10B981]"
                                : "bg-[#F43F5E]/15 text-[#F43F5E]"
                            }`}
                          >
                            FV {formatSignedPct(upsidePct, 0)}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onJumpToSymbol(inst.symbol, "mood")}
                          title="Market Mood Meter"
                          className={`rounded-full px-2 py-0.5 font-mono-num text-[11px] font-medium cursor-pointer ${
                            mmmScore <= -50
                              ? "bg-[#10B981]/15 text-[#10B981]"
                              : mmmScore >= 50
                              ? "bg-[#F43F5E]/15 text-[#F43F5E]"
                              : "bg-white/[0.06] text-slate-300"
                          }`}
                        >
                          MMM {mmmScore > 0 ? "+" : ""}
                          {mmmScore.toFixed(0)}
                        </button>

                        <button
                          type="button"
                          onClick={() => onJumpToSymbol(inst.symbol, "smart-money")}
                          title={`Latest AI News Impact: ${newsImpact}`}
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                            newsImpact === "Bullish"
                              ? "bg-[#10B981]/10 text-[#10B981]"
                              : newsImpact === "Bearish"
                              ? "bg-[#F43F5E]/10 text-[#F43F5E]"
                              : "bg-white/[0.05] text-slate-400"
                          }`}
                        >
                          <Newspaper className="w-3 h-3" />
                          {newsImpact}
                        </button>

                        {hasInsiderBuy && (
                          <button
                            type="button"
                            onClick={() => onJumpToSymbol(inst.symbol, "smart-money")}
                            title="Recent Insider / Congress Buy"
                            className="inline-flex items-center gap-1 rounded-full bg-[#3B82F6]/15 text-[#3B82F6] px-2 py-0.5 text-[11px] font-medium cursor-pointer"
                          >
                            <Radar className="w-3 h-3" />
                            Insider
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onToggleStar(inst.symbol, inst.name, inst.category)}
                          aria-label={`Unstar ${inst.symbol}`}
                          className="p-1 text-[#3B82F6] hover:text-slate-400 cursor-pointer"
                        >
                          <Star className="w-3.5 h-3.5 fill-current" />
                        </button>
                      </div>
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Full Global Directory Quick-Pin */}
      <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-5">
        <div>
          <h2 className="text-sm font-semibold text-white">Global Market Directory</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Click any instrument to open its live TradingView chart or star it to your portable
            SQLite watchlist
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {MARKET_CATEGORIES.map((cat) => (
            <div key={cat.id} className="space-y-2">
              <div className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                {cat.label}
              </div>
              <div className="divide-y divide-white/[0.06] max-h-[340px] overflow-y-auto terminal-scroll pr-1">
                {cat.instruments.map((inst) => {
                  const starred = starredSet.has(inst.symbol);
                  return (
                    <div
                      key={inst.symbol}
                      className="py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => onJumpToSymbol(inst.symbol, "chart")}
                        className="text-left min-w-0 hover:text-[#3B82F6] transition cursor-pointer"
                      >
                        <span className="font-mono-num font-semibold text-white mr-2">
                          {inst.ticker}
                        </span>
                        <span className="text-slate-400 truncate">{inst.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleStar(inst.symbol, inst.name, inst.category)}
                        className={`p-1 cursor-pointer ${
                          starred ? "text-[#3B82F6]" : "text-slate-600 hover:text-slate-300"
                        }`}
                      >
                        <Star className={`w-3.5 h-3.5 ${starred ? "fill-current" : ""}`} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
