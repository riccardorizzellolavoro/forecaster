"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Bookmark } from "lucide-react";
import { api } from "@/lib/api";
import type { InstrumentSummary } from "@/lib/types";
import { formatPrice, formatSignedPct } from "@/lib/utils";

const DEFAULT_PINNED = ["AAPL", "NVDA", "MSFT", "EURUSD", "BTCUSD", "GC=F", "GOOGL", "AMZN", "AMD"];

export default function WatchlistPage() {
  const [instruments, setInstruments] = useState<InstrumentSummary[]>([]);
  const [pinned, setPinned] = useState<string[]>(DEFAULT_PINNED);

  useEffect(() => {
    api.getInstruments().then(setInstruments).catch(() => {});
  }, []);

  const togglePin = (ticker: string) => {
    setPinned((prev) =>
      prev.includes(ticker) ? prev.filter((t) => t !== ticker) : [...prev, ticker]
    );
  };

  const watchlist = instruments.filter((i) => pinned.includes(i.ticker));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Watchlist</h1>
        <p className="mt-1 text-sm text-slate-400">
          Your core multi-asset universe—click any card to open its unified research workspace.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {watchlist.map((inst) => (
          <div
            key={inst.ticker}
            className="rounded-xl bg-[#12161F] hover:bg-[#161B26] border border-white/[0.08] p-6 transition-colors flex flex-col justify-between gap-5"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-xs font-medium text-slate-400">
                  {inst.ticker} · {inst.asset_class.toUpperCase()}
                </span>
                <button
                  type="button"
                  onClick={() => togglePin(inst.ticker)}
                  aria-label={`Remove ${inst.ticker} from watchlist`}
                  className="text-[#3B82F6] hover:text-slate-400 transition cursor-pointer"
                >
                  <Bookmark className="w-4 h-4 fill-current" />
                </button>
              </div>

              <div className="mt-3 flex items-baseline justify-between gap-2">
                <span className="text-2xl font-semibold tabular-nums text-white">
                  {formatPrice(inst.price, inst.asset_class)}
                </span>
                <span
                  className={`font-mono-num text-sm font-medium ${
                    inst.change_1d_pct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                  }`}
                >
                  {formatSignedPct(inst.change_1d_pct)}
                </span>
              </div>

              <p className="mt-1 text-sm text-slate-400 truncate">{inst.name}</p>
            </div>

            <Link
              href={`/terminal/${encodeURIComponent(inst.ticker)}`}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#3B82F6] hover:text-blue-400 transition-colors"
            >
              Open Research Workspace
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
