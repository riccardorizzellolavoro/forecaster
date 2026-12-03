"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function ProductShowcase() {
  const [includeLynch, setIncludeLynch] = useState(true);
  const [showSource, setShowSource] = useState(false);

  const fvValue = includeLynch ? 261.79 : 302.21;
  const upsidePct = ((fvValue - 248.5) / 248.5) * 100;

  return (
    <>
      {/* 3 Clean Interactive Feature Cards */}
      <section
        id="features"
        className="w-full bg-[#0B0E14] border-t border-white/[0.08] py-24 px-6"
      >
        <div className="max-w-6xl mx-auto">
          <div className="max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              Institutional research without the noise
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-400 leading-relaxed">
              Every metric is deterministic, transparent, and progressively disclosed when you need
              the underlying math.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Card 1: Fair Value in Seconds */}
            <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">
                    1. Fair Value in Seconds
                  </span>
                  <span className="text-xs font-medium text-[#10B981] tabular-nums">
                    +{upsidePct.toFixed(1)}% Undervalued
                  </span>
                </div>

                <div className="mt-5 text-2xl font-semibold tabular-nums text-white">
                  ${fvValue.toFixed(2)}
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  AAPL composite target vs $248.50 market price
                </p>

                {/* Focused interactive control */}
                <div className="mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-between">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeLynch}
                      onChange={(e) => setIncludeLynch(e.target.checked)}
                      className="accent-[#3B82F6] rounded cursor-pointer"
                    />
                    Include Peter Lynch model
                  </label>
                  <span className="text-xs text-slate-500 tabular-nums">DCF · EVA · Lynch</span>
                </div>
              </div>

              <div className="space-y-4">
                <p className="text-sm text-slate-400 leading-relaxed">
                  Combine transparent DCF, EVA, and Peter Lynch models with Piotroski quality scores
                  in one glance.
                </p>
                <Link
                  href="/terminal/AAPL"
                  className="inline-flex items-center gap-1 text-sm font-medium text-[#3B82F6] hover:text-blue-400 transition-colors"
                >
                  Open AAPL Valuation
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* Card 2: 30-Year Seasonality */}
            <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">
                    2. 30-Year Seasonality
                  </span>
                  <span className="text-xs font-medium text-[#10B981] tabular-nums">
                    Nov 15 – Dec 31
                  </span>
                </div>

                <div className="mt-5 text-2xl font-semibold tabular-nums text-white">
                  85.0% Win Rate
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  Detrended 10Y / 20Y / 30Y annualized cycle
                </p>

                {/* Minimalist single-focus SVG sparkline */}
                <div className="mt-5 pt-4 border-t border-white/[0.08]">
                  <svg viewBox="0 0 280 72" className="w-full h-16" aria-hidden="true">
                    <rect
                      x="228"
                      y="6"
                      width="46"
                      height="60"
                      rx="4"
                      fill="rgba(16, 185, 129, 0.14)"
                    />
                    <path
                      d="M 4 50 C 42 40, 74 52, 114 36 C 154 24, 184 42, 228 30 L 274 12"
                      fill="none"
                      stroke="#10B981"
                      strokeWidth="2"
                    />
                    <path
                      d="M 4 54 C 46 46, 80 56, 120 42 C 160 30, 190 46, 228 36 L 274 18"
                      fill="none"
                      stroke="#3B82F6"
                      strokeWidth="1.5"
                      opacity="0.7"
                    />
                  </svg>
                </div>
              </div>

              <div className="space-y-4">
                <p className="text-sm text-slate-400 leading-relaxed">
                  Strip away secular drift to spot repeating calendar windows and backtest exact
                  drawdowns in seconds.
                </p>
                <Link
                  href="/terminal/AAPL?tab=seasonality"
                  className="inline-flex items-center gap-1 text-sm font-medium text-[#3B82F6] hover:text-blue-400 transition-colors"
                >
                  Explore 30Y Cycles
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* Card 3: Citation-Backed AI Analyst */}
            <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">
                    3. Citation-Backed AI Analyst
                  </span>
                  <span className="text-xs font-medium text-[#10B981]">Zero Hallucinations</span>
                </div>

                <div className="mt-5 text-2xl font-semibold tabular-nums text-white">
                  100% Grounded
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  Every number links directly to SEC filings
                </p>

                {/* Focused clickable citation demo */}
                <div className="mt-5 pt-4 border-t border-white/[0.08] text-xs text-slate-300 leading-relaxed">
                  Q3 &apos;26 gross margin printed at 46.2% with $24.5B in buybacks.{" "}
                  <button
                    type="button"
                    onClick={() => setShowSource((s) => !s)}
                    className="inline-flex items-center rounded bg-[#3B82F6]/15 hover:bg-[#3B82F6]/25 px-1.5 py-0.5 font-mono-num text-[11px] font-medium text-[#3B82F6] transition cursor-pointer"
                  >
                    [Transcript Q3 &apos;26, ¶14]
                  </button>
                  {showSource && (
                    <p className="mt-2.5 text-[11px] text-slate-400 border-l-2 border-[#3B82F6] pl-2.5">
                      Verified — Kevan Parekh (CFO): &ldquo;Q3 &apos;26 gross margin printed at
                      46.2%, pressured by a 140 bps FX headwind...&rdquo;
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <p className="text-sm text-slate-400 leading-relaxed">
                  Audit earnings transcripts for red flags and tone shifts with clickable citations—or
                  a strict &ldquo;Not disclosed&rdquo; response.
                </p>
                <Link
                  href="/terminal/AAPL?tab=filings"
                  className="inline-flex items-center gap-1 text-sm font-medium text-[#3B82F6] hover:text-blue-400 transition-colors"
                >
                  Open AI Filing Drawer
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Calm Minimal Tutorials Section */}
      <section
        id="tutorials"
        className="w-full bg-[#0B0E14] border-t border-white/[0.08] py-20 px-6"
      >
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-white">Quick Guides</h2>
              <p className="mt-2 text-sm text-slate-400">
                Learn the three core Forecaster workflows in under 10 minutes.
              </p>
            </div>
            <Link
              href="/terminal/screener"
              className="text-sm font-medium text-[#3B82F6] hover:text-blue-400 transition-colors"
            >
              Launch Multi-Asset Screener →
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                title: "Screening Undervalued Quality",
                subtitle: "One-click preset for >20% upside & Piotroski ≥ 7",
                href: "/terminal/screener",
              },
              {
                title: "Drag-Selecting Seasonal Windows",
                subtitle: "Backtesting 20-year win rate and max drawdown",
                href: "/terminal/GC=F?tab=seasonality",
              },
              {
                title: "Tracking COT & Form 4 Clusters",
                subtitle: "Aligning Commercial Hedgers with insider buys",
                href: "/terminal/AAPL?tab=smart-money",
              },
            ].map((guide) => (
              <Link
                key={guide.title}
                href={guide.href}
                className="rounded-xl bg-[#12161F] hover:bg-[#161B26] border border-white/[0.08] p-6 transition-colors group"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-white">{guide.title}</h3>
                  <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-white transition-colors shrink-0" />
                </div>
                <p className="mt-2 text-sm text-slate-400">{guide.subtitle}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
