"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, X, XCircle } from "lucide-react";
import { ValuationGauge } from "@/components/charts/ValuationGauge";
import type { ValuationResponse } from "@/lib/types";
import { formatSignedPct } from "@/lib/utils";

interface CustomizeModelsDrawerProps {
  open: boolean;
  valuation: ValuationResponse | null;
  enabledModels: string[];
  onToggleModel: (modelId: string) => void;
  onClose: () => void;
}

export function CustomizeModelsDrawer({
  open,
  valuation,
  enabledModels,
  onToggleModel,
  onClose,
}: CustomizeModelsDrawerProps) {
  const [expandedModel, setExpandedModel] = useState<string | null>(null);
  const [showPiotroskiDetails, setShowPiotroskiDetails] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || !valuation) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Customize Valuation Models"
        data-testid="customize-models-drawer"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:w-[460px] h-full bg-[#12161F] border-l border-white/[0.08] flex flex-col shadow-2xl"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Customize Models · <span className="font-mono-num">{valuation.instrument.ticker}</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Toggle DCF, EVA, and Peter Lynch to recalculate Fair Value live
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close model customization drawer"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto terminal-scroll p-6 space-y-8">
          {!valuation.supports_equity_valuation ? (
            <div className="space-y-2">
              <p className="text-sm font-medium text-white">Non-Equity Macro Asset</p>
              <p className="text-sm text-slate-400 leading-relaxed">{valuation.macro_note}</p>
            </div>
          ) : (
            <>
              {/* Live Recalculating Gauge */}
              <ValuationGauge
                mispricingPct={valuation.mispricing_pct}
                fairValue={valuation.composite_fair_value}
                currentPrice={valuation.current_price}
                verdict={valuation.verdict}
              />

              {/* Valuation Model Toggles */}
              <div className="space-y-1">
                <div className="text-xs font-medium text-slate-400 uppercase tracking-wider pb-2">
                  Valuation Models
                </div>
                <div className="divide-y divide-white/[0.08]">
                  {valuation.models.map((m) => {
                    const checked = enabledModels.includes(m.id);
                    const isOpen = expandedModel === m.id;
                    return (
                      <div key={m.id} className="py-4 first:pt-2">
                        <div className="flex items-start justify-between gap-3">
                          <label className="flex items-start gap-3 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => onToggleModel(m.id)}
                              data-testid={`model-checkbox-${m.id}`}
                              className="mt-1 w-4 h-4 accent-[#3B82F6] rounded cursor-pointer"
                            />
                            <div>
                              <div className="text-sm font-medium text-white">{m.name}</div>
                              <div className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                                {m.summary}
                              </div>
                            </div>
                          </label>
                          <div className="text-right shrink-0">
                            <div className="font-mono-num text-sm font-semibold text-white">
                              ${m.fair_value.toFixed(2)}
                            </div>
                            <div
                              className={`font-mono-num text-xs font-medium ${
                                m.upside_pct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                              }`}
                            >
                              {formatSignedPct(m.upside_pct, 1)}
                            </div>
                          </div>
                        </div>

                        {/* Progressive disclosure for formula steps */}
                        <button
                          type="button"
                          onClick={() => setExpandedModel(isOpen ? null : m.id)}
                          className="mt-2.5 ml-7 inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-white transition cursor-pointer"
                        >
                          {isOpen ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                          Formula breakdown
                        </button>

                        {isOpen && (
                          <div className="mt-3 ml-7 space-y-2 border-l border-white/[0.08] pl-3.5">
                            {m.steps.map((st) => (
                              <div
                                key={st.label}
                                className="flex items-center justify-between gap-2 text-xs"
                              >
                                <span className="text-slate-400 truncate">{st.label}</span>
                                <span className="font-mono-num font-medium text-slate-200 shrink-0">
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

              {/* Accounting Quality Triad (Piotroski, Altman, Beneish) */}
              <div className="space-y-4 pt-2 border-t border-white/[0.08]">
                <div className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                  Accounting Quality &amp; Risk
                </div>

                <div className="grid grid-cols-3 gap-4">
                  {valuation.piotroski && (
                    <div>
                      <div className="text-xs text-slate-400">Piotroski F</div>
                      <div className="text-xl font-semibold tabular-nums text-white mt-1">
                        {valuation.piotroski.score}/9
                      </div>
                      <div
                        className={`text-xs mt-0.5 ${
                          valuation.piotroski.score >= 7 ? "text-[#10B981]" : "text-slate-400"
                        }`}
                      >
                        {valuation.piotroski.verdict}
                      </div>
                    </div>
                  )}

                  {valuation.altman && (
                    <div>
                      <div className="text-xs text-slate-400">Altman Z</div>
                      <div className="text-xl font-semibold tabular-nums text-white mt-1">
                        {valuation.altman.z_score.toFixed(2)}
                      </div>
                      <div
                        className={`text-xs mt-0.5 ${
                          valuation.altman.zone === "Safe Zone"
                            ? "text-[#10B981]"
                            : valuation.altman.zone === "Distress Zone"
                            ? "text-[#F43F5E]"
                            : "text-slate-400"
                        }`}
                      >
                        {valuation.altman.zone}
                      </div>
                    </div>
                  )}

                  {valuation.beneish && (
                    <div>
                      <div className="text-xs text-slate-400">Beneish M</div>
                      <div className="text-xl font-semibold tabular-nums text-white mt-1">
                        {valuation.beneish.m_score.toFixed(2)}
                      </div>
                      <div
                        className={`text-xs mt-0.5 ${
                          valuation.beneish.risk_flag === "Unlikely Manipulator"
                            ? "text-[#10B981]"
                            : "text-[#F43F5E]"
                        }`}
                      >
                        {valuation.beneish.risk_flag === "Unlikely Manipulator"
                          ? "Clean"
                          : "Elevated"}
                      </div>
                    </div>
                  )}
                </div>

                {valuation.piotroski && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowPiotroskiDetails((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#3B82F6] hover:text-blue-400 transition cursor-pointer"
                    >
                      {showPiotroskiDetails ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                      {showPiotroskiDetails
                        ? "Hide 9-point Piotroski audit"
                        : "Inspect 9-point Piotroski audit"}
                    </button>

                    {showPiotroskiDetails && (
                      <div className="mt-3 divide-y divide-white/[0.06]">
                        {valuation.piotroski.criteria.map((c) => (
                          <div
                            key={c.code}
                            className="py-2 flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="text-slate-300">{c.label}</span>
                            <span className="flex items-center gap-2 shrink-0 font-mono-num text-slate-400">
                              {c.current_value}
                              {c.passed ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5 text-[#F43F5E]" />
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
