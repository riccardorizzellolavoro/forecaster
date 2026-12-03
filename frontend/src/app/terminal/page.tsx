"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  Calculator,
  CalendarRange,
  Filter,
  Radar,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { LightweightOhlcChart } from "@/components/charts/LightweightOhlcChart";
import { api } from "@/lib/api";
import type {
  OhlcvResponse,
  SeasonalityResponse,
  SmartMoneyResponse,
  ValuationResponse,
} from "@/lib/types";
import { formatCompactUsd, formatPrice, formatSignedPct } from "@/lib/utils";

const HERO_TICKERS = ["AAPL", "NVDA", "MSFT", "EURUSD", "BTCUSD", "GC=F"];
const TIMEFRAMES = [
  { label: "6M", days: 126 },
  { label: "1Y", days: 252 },
  { label: "2Y", days: 504 },
  { label: "5Y", days: 1260 },
];

function TerminalOverviewContent() {
  const searchParams = useSearchParams();
  const initialTicker = (searchParams.get("ticker") || "AAPL").toUpperCase();

  const [ticker, setTicker] = useState(initialTicker);
  const [days, setDays] = useState(504);
  const [ohlcv, setOhlcv] = useState<OhlcvResponse | null>(null);
  const [valuation, setValuation] = useState<ValuationResponse | null>(null);
  const [seasonality, setSeasonality] = useState<SeasonalityResponse | null>(null);
  const [smartMoney, setSmartMoney] = useState<SmartMoneyResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      api.getOhlcv(ticker, days),
      api.getValuation(ticker),
      api.getSeasonality(ticker, 319, 365, 20),
      api.getSmartMoney({ contract: ticker === "EURUSD" ? "6E=F" : ticker === "GC=F" || ticker === "BTCUSD" ? ticker : "GC=F" }),
    ])
      .then(([o, v, s, sm]) => {
        if (cancelled) return;
        setOhlcv(o);
        setValuation(v);
        setSeasonality(s);
        setSmartMoney(sm);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [ticker, days]);

  const inst = ohlcv?.instrument;

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      {/* Top Bar: Ticker Selector & Quick Module Links */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
            Financial Intelligence Terminal
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time OHLCV, multi-model valuation, 30-year detrended seasonality &amp; CFTC smart money
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {HERO_TICKERS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTicker(t)}
              className={`font-mono-num text-xs font-bold px-3 py-1.5 rounded-lg border transition cursor-pointer ${
                ticker === t
                  ? "bg-[#5C9CE6] border-[#5C9CE6] text-white shadow"
                  : "bg-[#0F1624] border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#0F1624] border border-slate-800 p-4">
          <div className="text-[11px] font-semibold text-slate-400">
            {inst ? `${inst.ticker} • ${inst.name}` : "Loading..."}
          </div>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <span className="font-mono-num text-2xl font-black text-white">
              {inst ? formatPrice(inst.price, inst.asset_class) : "—"}
            </span>
            {inst && (
              <span
                className={`inline-flex items-center gap-0.5 font-mono-num text-xs font-bold ${
                  inst.change_1d_pct >= 0 ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {inst.change_1d_pct >= 0 ? (
                  <TrendingUp className="w-3.5 h-3.5" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5" />
                )}
                {formatSignedPct(inst.change_1d_pct)}
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {inst?.market_cap_usd
              ? `Mkt Cap: ${formatCompactUsd(inst.market_cap_usd)}`
              : `${inst?.exchange || ""} • ${inst?.sector || ""}`}
          </div>
        </div>

        <Link
          href={`/terminal/valuation/${encodeURIComponent(ticker)}`}
          className="rounded-2xl bg-[#0F1624] hover:bg-[#131C2F] border border-slate-800 hover:border-[#5C9CE6]/50 p-4 transition group"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
            <span>Composite Fair Value</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-[#5C9CE6]" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono-num text-2xl font-black text-white">
              {valuation?.composite_fair_value
                ? `$${valuation.composite_fair_value.toFixed(2)}`
                : "Macro Asset"}
            </span>
            {valuation?.mispricing_pct !== null && valuation?.mispricing_pct !== undefined && (
              <span
                className={`font-mono-num text-xs font-bold ${
                  valuation.mispricing_pct >= 0 ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {formatSignedPct(valuation.mispricing_pct, 1)}
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {valuation?.piotroski
              ? `Piotroski ${valuation.piotroski.score}/9 • Altman Z ${valuation.altman?.z_score}`
              : "Click to inspect fundamental models"}
          </div>
        </Link>

        <Link
          href={`/terminal/seasonality/${encodeURIComponent(ticker)}`}
          className="rounded-2xl bg-[#0F1624] hover:bg-[#131C2F] border border-slate-800 hover:border-emerald-500/50 p-4 transition group"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
            <span>Seasonal Window (Nov 15–Dec 31)</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-emerald-400" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono-num text-2xl font-black text-emerald-400">
              {seasonality ? `${seasonality.selected_window.win_rate_pct.toFixed(0)}%` : "—"}
            </span>
            <span className="font-mono-num text-xs font-bold text-slate-300">
              {seasonality
                ? `Avg ${formatSignedPct(seasonality.selected_window.avg_return_pct)}`
                : ""}
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {seasonality
              ? `${seasonality.available_years}Y history • Max DD ${seasonality.selected_window.avg_max_drawdown_pct}%`
              : "Loading 30Y detrended cycle..."}
          </div>
        </Link>

        <Link
          href="/terminal/smart-money"
          className="rounded-2xl bg-[#0F1624] hover:bg-[#131C2F] border border-slate-800 hover:border-amber-500/50 p-4 transition group"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
            <span>Smart Money &amp; COT Pulse</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-amber-400" />
          </div>
          <div className="mt-1.5 font-mono-num text-2xl font-black text-amber-400">
            {smartMoney ? `${smartMoney.alerts.length} Alerts` : "—"}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 truncate">
            {smartMoney?.alerts[0]
              ? `${smartMoney.alerts[0].contract_code}: ${smartMoney.alerts[0].signal}`
              : "CFTC COT & SEC Form 4 Clusters"}
          </div>
        </Link>
      </div>

      {/* Main TradingView Lightweight OHLCV Chart */}
      <div className="rounded-2xl bg-[#0F1624] border border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold text-white">
                {ticker} — Daily OHLCV Price &amp; Volume
              </h2>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                TradingView Lightweight Charts
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Source: {ohlcv?.source || "Loading..."}
            </p>
          </div>
          <div className="flex items-center gap-1 bg-[#090D16] border border-slate-800 rounded-lg p-1">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf.label}
                type="button"
                onClick={() => setDays(tf.days)}
                className={`px-2.5 py-1 rounded-md text-xs font-bold transition cursor-pointer ${
                  days === tf.days
                    ? "bg-[#5C9CE6] text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>
        </div>

        {loading || !ohlcv ? (
          <div className="h-[380px] rounded-xl bg-[#0B111E] border border-slate-800 animate-pulse flex items-center justify-center text-xs text-slate-500">
            Rendering OHLCV candlestick chart...
          </div>
        ) : (
          <LightweightOhlcChart
            bars={ohlcv.bars}
            assetClass={ohlcv.instrument.asset_class}
            height={380}
          />
        )}
      </div>

      {/* Quick Launch Workspace Modules */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            title: "Deterministic Valuation",
            desc: "Toggle DCF, EVA & Peter Lynch checkboxes + audit Piotroski F-Score, Altman Z & Beneish M.",
            href: `/terminal/valuation/${encodeURIComponent(ticker)}`,
            icon: Calculator,
            accent: "text-[#5C9CE6]",
          },
          {
            title: "30Y Detrended Seasonality",
            desc: "Drag-select any calendar window across 10Y/20Y/30Y curves with year-by-year backtest table.",
            href: `/terminal/seasonality/${encodeURIComponent(ticker)}`,
            icon: CalendarRange,
            accent: "text-emerald-400",
          },
          {
            title: "CFTC COT & Insiders",
            desc: "Track Commercial Hedger extreme percentiles, SEC Form 4 cluster buys & US Congress trades.",
            href: "/terminal/smart-money",
            icon: Radar,
            accent: "text-amber-400",
          },
          {
            title: "Multi-Asset Screener",
            desc: "Combine >20% Fair Value upside, Piotroski >= 7, >75% 30D seasonal win rate & insider buys.",
            href: "/terminal/screener",
            icon: Filter,
            accent: "text-[#F45B9C]",
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.title}
              href={card.href}
              className="rounded-2xl bg-[#0F1624] hover:bg-[#141E33] border border-slate-800 hover:border-slate-600 p-5 transition flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between">
                  <Icon className={`w-5 h-5 ${card.accent}`} />
                  <ArrowUpRight className="w-4 h-4 text-slate-600 group-hover:text-white transition" />
                </div>
                <h3 className="mt-3 text-sm font-extrabold text-white">{card.title}</h3>
                <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">{card.desc}</p>
              </div>
              <div className="mt-4 text-[11px] font-bold text-[#7CB5F5] flex items-center gap-1">
                Open Module
              </div>
            </Link>
          );
        })}
      </div>

      {/* Zero-Hallucination Reminder Strip */}
      <div className="rounded-xl bg-[#0B1220] border border-slate-800/90 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          Use the persistent <strong className="text-white">AI for Finance</strong> drawer on the right to audit {ticker}&apos;s Q1–Q4 transcripts with inline clickable source citations.
        </span>
        <span className="font-mono-num text-[11px] text-slate-500">Press ⌘K to jump anywhere</span>
      </div>
    </div>
  );
}

export default function TerminalOverviewPage() {
  return (
    <Suspense
      fallback={
        <div className="h-96 rounded-2xl bg-[#0F1624] border border-slate-800 animate-pulse flex items-center justify-center text-xs text-slate-500">
          Loading Forecaster Terminal...
        </div>
      }
    >
      <TerminalOverviewContent />
    </Suspense>
  );
}
