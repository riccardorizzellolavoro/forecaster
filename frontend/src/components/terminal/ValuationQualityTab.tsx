"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { ValuationGauge } from "@/components/charts/ValuationGauge";
import { TradingViewEmbedWidget } from "@/components/tradingview/TradingViewEmbedWidget";
import type { ValuationOverride } from "@/lib/db";
import type { MarketInstrument } from "@/lib/markets";
import type { LocalValuationResult } from "@/lib/quant/valuation";
import { formatSignedPct } from "@/lib/utils";

interface ValuationQualityTabProps {
  instrument: MarketInstrument;
  valuation: LocalValuationResult;
  override: ValuationOverride;
  onUpdateOverride: (next: ValuationOverride) => void;
  onResetOverride: () => void;
}

export function ValuationQualityTab({
  instrument,
  valuation,
  override,
  onUpdateOverride,
  onResetOverride,
}: ValuationQualityTabProps) {
  const [subTab, setSubTab] = useState<"models" | "statements">("models");
  const [expandedModel, setExpandedModel] = useState<string | null>(null);
  const [showPiotroski, setShowPiotroski] = useState(true);

  const toggleModel = (id: string) => {
    const next = override.enabledModels.includes(id)
      ? override.enabledModels.filter((m) => m !== id)
      : [...override.enabledModels, id];
    onUpdateOverride({ ...override, enabledModels: next });
  };

  if (!instrument.isEquity || !valuation.isEquity) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
          <h2 className="text-base font-semibold text-white">
            {instrument.symbol} · Non-Equity Instrument ({instrument.category.toUpperCase()})
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Corporate cash-flow valuation models (DCF, EVA, Peter Lynch, Piotroski, Altman, Beneish)
            apply to equities. Inspect live TradingView Technicals below or switch to Seasonality &amp;
            Smart Money COT.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-white">Technical Analysis Gauge</h3>
            <TradingViewEmbedWidget
              height={420}
              scriptUrl="https://s3.tradingview.com/external-embedding/embed-widget-technical-analysis.js"
              config={{
                interval: "1D",
                width: "100%",
                isTransparent: true,
                height: 420,
                symbol: instrument.symbol,
                showIntervalTabs: true,
                displayMode: "single",
                locale: "en",
                colorTheme: "dark",
              }}
            />
          </div>

          <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
            <h3 className="text-sm font-semibold text-white">Symbol Profile</h3>
            <TradingViewEmbedWidget
              height={420}
              scriptUrl="https://s3.tradingview.com/external-embedding/embed-widget-symbol-profile.js"
              config={{
                width: "100%",
                height: 420,
                isTransparent: true,
                colorTheme: "dark",
                symbol: instrument.symbol,
                locale: "en",
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Sub-tab Bar: Quant Models (Primary) vs Raw Statements (TradingView Financials) */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center rounded-lg bg-[#12161F] border border-white/[0.08] p-0.5">
          <button
            type="button"
            onClick={() => setSubTab("models")}
            data-testid="val-subtab-models"
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
              subTab === "models" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            Quant Models &amp; Quality
          </button>
          <button
            type="button"
            onClick={() => setSubTab("statements")}
            data-testid="val-subtab-statements"
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
              subTab === "statements" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            Raw Statements
          </button>
        </div>

        {subTab === "models" && (
          <button
            type="button"
            onClick={onResetOverride}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#12161F] hover:bg-white/[0.06] border border-white/[0.08] px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Overrides
          </button>
        )}
      </div>

      {subTab === "models" ? (
        <>
          {/* Row 1: Fair Value Gauge + Toggleable DCF/EVA/Lynch Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-xl bg-[#12161F] border border-white/[0.08] p-6 flex flex-col justify-between gap-5">
              <div>
                <h2 className="text-sm font-semibold text-white">Composite Fair Value</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {valuation.activeModelIds.length} of 3 models enabled · Persisted to SQLite
                </p>
              </div>

              <ValuationGauge
                mispricingPct={valuation.mispricingPct}
                fairValue={valuation.compositeFairValue}
                currentPrice={valuation.currentPrice}
                verdict={valuation.verdict}
              />

              {/* Compact Override Inputs */}
              <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/[0.08]">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">WACC %</label>
                  <input
                    type="number"
                    step="0.2"
                    value={override.waccPct ?? valuation.waccPct}
                    onChange={(e) =>
                      onUpdateOverride({
                        ...override,
                        waccPct: Number(e.target.value) || valuation.waccPct,
                      })
                    }
                    className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-2.5 py-1.5 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">5Y FCF %</label>
                  <input
                    type="number"
                    step="0.5"
                    value={override.fcfGrowth5yPct ?? valuation.fcfGrowth5yPct}
                    onChange={(e) =>
                      onUpdateOverride({
                        ...override,
                        fcfGrowth5yPct: Number(e.target.value) || valuation.fcfGrowth5yPct,
                      })
                    }
                    className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-2.5 py-1.5 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Terminal %</label>
                  <input
                    type="number"
                    step="0.2"
                    value={override.terminalGrowthPct ?? valuation.terminalGrowthPct}
                    onChange={(e) =>
                      onUpdateOverride({
                        ...override,
                        terminalGrowthPct: Number(e.target.value) || valuation.terminalGrowthPct,
                      })
                    }
                    className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-2.5 py-1.5 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
              <div className="pb-4 border-b border-white/[0.08]">
                <h2 className="text-sm font-semibold text-white">Toggleable Valuation Models</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Check or uncheck DCF, EVA, and Peter Lynch to dynamically recalculate Fair Value
                </p>
              </div>

              <div className="divide-y divide-white/[0.08]">
                {valuation.models.map((m) => {
                  const checked = override.enabledModels.includes(m.id);
                  const isOpen = expandedModel === m.id;
                  return (
                    <div key={m.id} className="py-5 first:pt-4 last:pb-0">
                      <div className="flex items-start justify-between gap-4">
                        <label className="flex items-start gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleModel(m.id)}
                            data-testid={`model-checkbox-${m.id}`}
                            className="mt-1 w-4 h-4 accent-[#3B82F6] rounded cursor-pointer"
                          />
                          <div>
                            <div className="text-sm font-semibold text-white">{m.name}</div>
                            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                              {m.summary}
                            </p>
                          </div>
                        </label>

                        <div className="text-right shrink-0">
                          <div className="font-mono-num text-base font-semibold text-white">
                            ${m.fairValue.toFixed(2)}
                          </div>
                          <div
                            className={`font-mono-num text-xs font-medium ${
                              m.upsidePct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                            }`}
                          >
                            {formatSignedPct(m.upsidePct, 1)}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedModel(isOpen ? null : m.id)}
                        className="mt-2.5 ml-7 inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer"
                      >
                        {isOpen ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                        Formula steps
                      </button>

                      {isOpen && (
                        <div className="mt-3 ml-7 space-y-2 border-l border-white/[0.08] pl-4">
                          {m.steps.map((st) => (
                            <div
                              key={st.label}
                              className="flex items-center justify-between gap-3 text-xs"
                            >
                              <span className="text-slate-400">
                                {st.label}{" "}
                                <span className="font-mono-num text-[11px] text-slate-500">
                                  ({st.expression})
                                </span>
                              </span>
                              <span className="font-mono-num font-medium text-white shrink-0">
                                {st.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Row 2: Quality & Risk Scorecards (Piotroski, Altman, Beneish) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {valuation.piotroski && (
              <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">Piotroski F-Score</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      valuation.piotroski.score >= 7
                        ? "bg-[#10B981]/15 text-[#10B981]"
                        : "bg-white/[0.06] text-slate-300"
                    }`}
                  >
                    {valuation.piotroski.verdict} Quality
                  </span>
                </div>
                <div className="mt-3 text-2xl font-semibold tabular-nums text-white">
                  {valuation.piotroski.score} / 9
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  Profitability, leverage &amp; efficiency strength
                </p>
              </div>
            )}

            {valuation.altman && (
              <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">Altman Z-Score</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      valuation.altman.zone === "Safe Zone"
                        ? "bg-[#10B981]/15 text-[#10B981]"
                        : valuation.altman.zone === "Distress Zone"
                        ? "bg-[#F43F5E]/15 text-[#F43F5E]"
                        : "bg-white/[0.06] text-slate-300"
                    }`}
                  >
                    {valuation.altman.zone}
                  </span>
                </div>
                <div className="mt-3 text-2xl font-semibold tabular-nums text-white">
                  {valuation.altman.zScore.toFixed(2)}
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  Solvency &amp; bankruptcy distance (&gt;2.99 safe)
                </p>
              </div>
            )}

            {valuation.beneish && (
              <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">Beneish M-Score</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      valuation.beneish.riskFlag === "Clean"
                        ? "bg-[#10B981]/15 text-[#10B981]"
                        : "bg-[#F43F5E]/15 text-[#F43F5E]"
                    }`}
                  >
                    {valuation.beneish.riskFlag === "Clean" ? "Low Risk" : "Elevated Risk"}
                  </span>
                </div>
                <div className="mt-3 text-2xl font-semibold tabular-nums text-white">
                  {valuation.beneish.mScore.toFixed(2)}
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  Earnings integrity check (&lt;-1.78 clean)
                </p>
              </div>
            )}
          </div>

          {/* Collapsible 9-Point Piotroski Table */}
          {valuation.piotroski && (
            <div className="rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
              <button
                type="button"
                onClick={() => setShowPiotroski((v) => !v)}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Piotroski 9-Point Accounting Audit
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Transparent FY26 vs FY25 binary pass/fail signals
                  </p>
                </div>
                {showPiotroski ? (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {showPiotroski && (
                <div className="mt-4 pt-4 border-t border-white/[0.08] overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                        <th className="py-2 pr-4">Criterion</th>
                        <th className="py-2 px-4 text-right">Current</th>
                        <th className="py-2 px-4 text-right">Prior</th>
                        <th className="py-2 pl-4 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {valuation.piotroski.criteria.map((c) => (
                        <tr key={c.code}>
                          <td className="py-2.5 pr-4 text-slate-200">{c.label}</td>
                          <td className="py-2.5 px-4 text-right font-mono-num text-white">
                            {c.currentValue}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono-num text-slate-400">
                            {c.priorValue}
                          </td>
                          <td className="py-2.5 pl-4 text-right">
                            {c.passed ? (
                              <CheckCircle2 className="w-4 h-4 text-[#10B981] inline" />
                            ) : (
                              <XCircle className="w-4 h-4 text-[#F43F5E] inline" />
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        /* Secondary Sub-Tab: TradingView Raw Statements & Technicals */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
            <h2 className="text-sm font-semibold text-white">
              Raw Financial Statements · {instrument.symbol}
            </h2>
            <TradingViewEmbedWidget
              height={540}
              scriptUrl="https://s3.tradingview.com/external-embedding/embed-widget-financials.js"
              config={{
                isTransparent: true,
                displayMode: "regular",
                width: "100%",
                height: 540,
                colorTheme: "dark",
                symbol: instrument.symbol,
                locale: "en",
              }}
            />
          </div>
          <div className="lg:col-span-4 rounded-xl bg-[#12161F] border border-white/[0.08] p-6 space-y-4">
            <h2 className="text-sm font-semibold text-white">Technical Gauge</h2>
            <TradingViewEmbedWidget
              height={540}
              scriptUrl="https://s3.tradingview.com/external-embedding/embed-widget-technical-analysis.js"
              config={{
                interval: "1D",
                width: "100%",
                isTransparent: true,
                height: 540,
                symbol: instrument.symbol,
                showIntervalTabs: true,
                displayMode: "single",
                locale: "en",
                colorTheme: "dark",
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
