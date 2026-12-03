"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Info,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { ValuationGauge } from "@/components/charts/ValuationGauge";
import { api } from "@/lib/api";
import type { ValuationResponse } from "@/lib/types";
import { formatPrice, formatSignedPct } from "@/lib/utils";

const QUICK_EQUITIES = ["AAPL", "NVDA", "MSFT", "GOOGL", "AMZN", "AMD", "AVGO", "META", "JPM"];

export default function ValuationPage() {
  const params = useParams<{ ticker: string }>();
  const router = useRouter();
  const ticker = decodeURIComponent(params.ticker || "AAPL").toUpperCase();

  const [enabledModels, setEnabledModels] = useState<string[]>(["dcf", "eva", "peter_lynch"]);
  const [data, setData] = useState<ValuationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .getValuation(ticker, enabledModels)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load valuation");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [ticker, enabledModels]);

  const toggleModel = (modelId: string) => {
    setEnabledModels((prev) =>
      prev.includes(modelId) ? prev.filter((m) => m !== modelId) : [...prev, modelId]
    );
  };

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      {/* Header & Quick Ticker Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
              {ticker} — Valuation &amp; Accounting Quality
            </h1>
            {data && (
              <span className="font-mono-num text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-200">
                {formatPrice(data.current_price, data.instrument.asset_class)}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {data?.instrument.name || "Loading..."} • Deterministic DCF, EVA, Peter Lynch, Piotroski F-Score, Altman Z &amp; Beneish M
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_EQUITIES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => router.push(`/terminal/valuation/${t}`)}
              className={`font-mono-num text-[11px] font-bold px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                t === ticker
                  ? "bg-[#5C9CE6] border-[#5C9CE6] text-white"
                  : "bg-[#0F1624] border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/40 p-4 text-sm text-rose-300">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="h-96 rounded-2xl bg-[#0F1624] border border-slate-800 animate-pulse flex items-center justify-center text-xs text-slate-500">
          Computing deterministic valuation models &amp; quality ratios...
        </div>
      ) : data && !data.supports_equity_valuation ? (
        /* Graceful Non-Equity Macro Asset View */
        <div className="rounded-2xl bg-[#0F1624] border border-slate-800 p-8 space-y-5">
          <div className="flex items-start gap-3">
            <Info className="w-6 h-6 text-[#5C9CE6] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-lg font-extrabold text-white">
                Macro / Non-Equity Instrument ({data.instrument.asset_class.toUpperCase()})
              </h2>
              <p className="text-sm text-slate-300 mt-1.5 max-w-2xl leading-relaxed">
                {data.macro_note}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Object.entries(data.financial_highlights).map(([k, v]) => (
              <div key={k} className="rounded-xl bg-[#090D16] border border-slate-800 p-4">
                <div className="text-[11px] text-slate-400">{k}</div>
                <div className="font-mono-num text-lg font-bold text-white mt-1">{String(v)}</div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href={`/terminal/seasonality/${encodeURIComponent(ticker)}`}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-bold text-white transition"
            >
              Open {ticker} 30-Year Seasonality
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/terminal/smart-money"
              className="inline-flex items-center gap-2 rounded-xl bg-[#5C9CE6] hover:bg-[#498AD8] px-4 py-2.5 text-xs font-bold text-white transition"
            >
              Open CFTC COT Positioning
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      ) : data ? (
        <>
          {/* Financial Highlights Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {Object.entries(data.financial_highlights).map(([label, val]) => (
              <div
                key={label}
                className="rounded-xl bg-[#0F1624] border border-slate-800 px-3.5 py-3"
              >
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {label}
                </div>
                <div className="font-mono-num text-base font-extrabold text-white mt-0.5">
                  {String(val)}
                </div>
              </div>
            ))}
          </div>

          {/* Core Interactive Composite Gauge + Model Checkboxes */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Gauge Panel */}
            <div className="lg:col-span-5 rounded-2xl bg-[#0F1624] border border-slate-800 p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-extrabold text-white">
                    Composite Fair Value Gauge
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Recalculates live as models are toggled ({data.active_model_ids.length}/3 active)
                  </p>
                </div>
                <span className="font-mono-num text-[10px] text-slate-500">
                  As of {data.as_of}
                </span>
              </div>

              <ValuationGauge
                mispricingPct={data.mispricing_pct}
                fairValue={data.composite_fair_value}
                currentPrice={data.current_price}
                verdict={data.verdict}
              />
            </div>

            {/* Interactive Model Toggles */}
            <div className="lg:col-span-7 rounded-2xl bg-[#0F1624] border border-slate-800 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-[#5C9CE6]" />
                  <h2 className="text-sm font-extrabold text-white">
                    Toggle Individual Valuation Models
                  </h2>
                </div>
                <span className="text-[11px] text-slate-400">
                  Check / uncheck to weight composite Fair Value
                </span>
              </div>

              <div className="space-y-3">
                {data.models.map((m) => {
                  const checked = enabledModels.includes(m.id);
                  return (
                    <div
                      key={m.id}
                      className={`rounded-xl border p-4 transition ${
                        checked
                          ? "bg-[#121D32] border-[#5C9CE6]/50"
                          : "bg-[#0A0F1A] border-slate-800/80 opacity-65"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <label className="flex items-center gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleModel(m.id)}
                            data-testid={`model-checkbox-${m.id}`}
                            className="w-4 h-4 accent-[#5C9CE6] rounded cursor-pointer"
                          />
                          <div>
                            <div className="text-sm font-extrabold text-white">{m.name}</div>
                            <div className="text-[11px] text-slate-400">{m.summary}</div>
                          </div>
                        </label>
                        <div className="text-right shrink-0">
                          <div className="font-mono-num text-lg font-black text-white">
                            ${m.fair_value.toFixed(2)}
                          </div>
                          <div
                            className={`font-mono-num text-xs font-bold ${
                              m.upside_pct >= 0 ? "text-emerald-400" : "text-rose-400"
                            }`}
                          >
                            {formatSignedPct(m.upside_pct, 1)} vs Market
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Transparent Step-by-Step Formula Breakdowns */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {data.models.map((m) => (
              <div
                key={m.id}
                className="rounded-2xl bg-[#0F1624] border border-slate-800 p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-white">{m.name}</h3>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        m.enabled
                          ? "bg-[#5C9CE6]/15 text-[#7CB5F5] border border-[#5C9CE6]/30"
                          : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {m.enabled ? "INCLUDED" : "EXCLUDED"}
                    </span>
                  </div>

                  {/* Inputs Grid */}
                  <div className="grid grid-cols-2 gap-2">
                    {Object.entries(m.inputs).map(([k, v]) => (
                      <div
                        key={k}
                        className="rounded-lg bg-[#090D16] border border-slate-800/80 px-2.5 py-2"
                      >
                        <div className="text-[10px] text-slate-400 truncate">{k}</div>
                        <div className="font-mono-num text-xs font-bold text-slate-100 mt-0.5">
                          {String(v)}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Computation Steps */}
                  <div className="space-y-1.5 pt-1">
                    {m.steps.map((st) => (
                      <div
                        key={st.label}
                        className="flex items-center justify-between gap-2 text-[11px] py-1.5 border-b border-slate-800/60 last:border-0"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-200 truncate">{st.label}</div>
                          <div className="font-mono-num text-[10px] text-slate-500 truncate">
                            {st.expression}
                          </div>
                        </div>
                        <div className="font-mono-num font-bold text-white shrink-0">
                          {st.value}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Accounting Quality Suite: Piotroski F-Score, Altman Z-Score, Beneish M-Score */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Piotroski F-Score (0-9) */}
            {data.piotroski && (
              <div className="xl:col-span-7 rounded-2xl bg-[#0F1624] border border-slate-800 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-extrabold text-white">
                      Piotroski F-Score (0–9 Fundamental Strength)
                    </h2>
                    <p className="text-xs text-slate-400">
                      9 binary accounting tests comparing TTM FY26 vs FY25 statements
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono-num text-2xl font-black text-emerald-400">
                      {data.piotroski.score} / {data.piotroski.max_score}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        data.piotroski.verdict === "Strong"
                          ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                          : data.piotroski.verdict === "Moderate"
                          ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                          : "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                      }`}
                    >
                      {data.piotroski.verdict}
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                        <th className="py-2 pr-3">Criterion</th>
                        <th className="py-2 px-2">Category</th>
                        <th className="py-2 px-2 text-right">Current</th>
                        <th className="py-2 px-2 text-right">Prior</th>
                        <th className="py-2 pl-2 text-right">Pass</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {data.piotroski.criteria.map((c) => (
                        <tr key={c.code} className="hover:bg-slate-900/40">
                          <td className="py-2 pr-3">
                            <div className="font-semibold text-slate-200">{c.label}</div>
                            <div className="text-[10px] text-slate-500">{c.rule}</div>
                          </td>
                          <td className="py-2 px-2 text-[11px] text-slate-400">{c.category}</td>
                          <td className="py-2 px-2 text-right font-mono-num font-bold text-white">
                            {c.current_value}
                          </td>
                          <td className="py-2 px-2 text-right font-mono-num text-slate-400">
                            {c.prior_value}
                          </td>
                          <td className="py-2 pl-2 text-right">
                            {c.passed ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 inline" />
                            ) : (
                              <XCircle className="w-4 h-4 text-rose-400 inline" />
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Altman Z & Beneish M Cards */}
            <div className="xl:col-span-5 space-y-5">
              {data.altman && (
                <div className="rounded-2xl bg-[#0F1624] border border-slate-800 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-extrabold text-white">
                        Altman Z-Score (Solvency)
                      </h3>
                      <p className="font-mono-num text-[10px] text-slate-400 mt-0.5">
                        {data.altman.formula}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="font-mono-num text-2xl font-black text-[#5C9CE6]">
                        {data.altman.z_score.toFixed(2)}
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          data.altman.zone === "Safe Zone"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : data.altman.zone === "Grey Zone"
                            ? "bg-amber-500/15 text-amber-300"
                            : "bg-rose-500/15 text-rose-400"
                        }`}
                      >
                        {data.altman.zone}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {Object.entries(data.altman.components).map(([k, v]) => (
                      <div
                        key={k}
                        className="rounded-lg bg-[#090D16] border border-slate-800 px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <span className="text-[10px] text-slate-400 truncate">{k}</span>
                        <span className="font-mono-num text-xs font-bold text-white">
                          {v.toFixed(3)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {data.beneish && (
                <div className="rounded-2xl bg-[#0F1624] border border-slate-800 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-extrabold text-white">
                        Beneish M-Score (Earnings Integrity)
                      </h3>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Threshold: &gt; {data.beneish.threshold} flags elevated manipulation risk
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="font-mono-num text-2xl font-black text-emerald-400">
                        {data.beneish.m_score.toFixed(2)}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          data.beneish.risk_flag === "Unlikely Manipulator"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-rose-500/15 text-rose-400"
                        }`}
                      >
                        {data.beneish.risk_flag === "Unlikely Manipulator" ? (
                          <ShieldCheck className="w-3 h-3" />
                        ) : (
                          <AlertTriangle className="w-3 h-3" />
                        )}
                        {data.beneish.risk_flag}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    {Object.entries(data.beneish.components).map(([k, v]) => (
                      <div
                        key={k}
                        className="rounded-lg bg-[#090D16] border border-slate-800 px-2.5 py-2 text-center"
                      >
                        <div className="text-[10px] text-slate-400 font-bold">{k}</div>
                        <div className="font-mono-num text-xs font-bold text-white mt-0.5">
                          {v.toFixed(2)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
