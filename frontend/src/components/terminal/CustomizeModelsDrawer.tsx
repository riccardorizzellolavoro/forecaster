"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, RotateCcw, X, XCircle } from "lucide-react";
import { ValuationGauge } from "@/components/charts/ValuationGauge";
import type { ValuationOverride } from "@/lib/db";
import type { LocalValuationResult } from "@/lib/quant/valuation";
import { formatSignedPct } from "@/lib/utils";

interface CustomizeModelsDrawerProps {
  open: boolean;
  valuation: LocalValuationResult;
  override: ValuationOverride;
  onUpdateOverride: (next: ValuationOverride) => void;
  onResetOverrides: () => void;
  onClose: () => void;
}

export function CustomizeModelsDrawer({
  open,
  valuation,
  override,
  onUpdateOverride,
  onResetOverrides,
  onClose,
}: CustomizeModelsDrawerProps) {
  const [expandedModel, setExpandedModel] = useState<string | null>(null);
  const [showPiotroski, setShowPiotroski] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || !valuation.isEquity) return null;

  const toggleModel = (id: string) => {
    const nextModels = override.enabledModels.includes(id)
      ? override.enabledModels.filter((m) => m !== id)
      : [...override.enabledModels, id];
    onUpdateOverride({ ...override, enabledModels: nextModels });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Local Fair Value Calculator"
        data-testid="customize-models-drawer"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:w-[460px] h-full bg-[#12161F] border-l border-white/[0.08] flex flex-col shadow-2xl"
      >
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Fair Value Calculator · <span className="font-mono-num">{valuation.symbol}</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Changes auto-save to your portable SQLite database
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onResetOverrides}
              title="Reset model overrides"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close fair value calculator"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto terminal-scroll p-6 space-y-7">
          <ValuationGauge
            mispricingPct={valuation.mispricingPct}
            fairValue={valuation.compositeFairValue}
            currentPrice={valuation.currentPrice}
            verdict={valuation.verdict}
          />

          {/* Editable DCF / EVA Local Assumptions (Persisted to SQLite) */}
          <div className="space-y-3 pt-2 border-t border-white/[0.08]">
            <div className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              Custom Local Assumptions
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">WACC (%)</label>
                <input
                  type="number"
                  step="0.2"
                  value={override.waccPct ?? valuation.waccPct}
                  onChange={(e) =>
                    onUpdateOverride({ ...override, waccPct: Number(e.target.value) || valuation.waccPct })
                  }
                  className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-2.5 py-1.5 font-mono-num text-xs text-white focus:outline-none focus:border-[#3B82F6]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">5Y FCF (%)</label>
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
                <label className="block text-[11px] text-slate-400 mb-1">Terminal (%)</label>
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

          {/* Model Checkboxes */}
          <div className="divide-y divide-white/[0.08]">
            {valuation.models.map((m) => {
              const checked = override.enabledModels.includes(m.id);
              const isOpen = expandedModel === m.id;
              return (
                <div key={m.id} className="py-4 first:pt-0">
                  <div className="flex items-start justify-between gap-3">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleModel(m.id)}
                        data-testid={`model-checkbox-${m.id}`}
                        className="mt-1 w-4 h-4 accent-[#3B82F6] rounded cursor-pointer"
                      />
                      <div>
                        <div className="text-sm font-medium text-white">{m.name}</div>
                        <div className="text-xs text-slate-400 mt-0.5">{m.summary}</div>
                      </div>
                    </label>
                    <div className="text-right shrink-0">
                      <div className="font-mono-num text-sm font-semibold text-white">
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
                    className="mt-2 ml-7 inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    Formula breakdown
                  </button>

                  {isOpen && (
                    <div className="mt-2.5 ml-7 space-y-1.5 border-l border-white/[0.08] pl-3">
                      {m.steps.map((st) => (
                        <div key={st.label} className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">{st.label}</span>
                          <span className="font-mono-num text-slate-200">{st.value}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Quality Scores */}
          {valuation.piotroski && valuation.altman && valuation.beneish && (
            <div className="space-y-4 pt-4 border-t border-white/[0.08]">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <div className="text-xs text-slate-400">Piotroski F</div>
                  <div className="text-xl font-semibold tabular-nums text-white mt-0.5">
                    {valuation.piotroski.score}/9
                  </div>
                  <div className="text-xs text-[#10B981]">{valuation.piotroski.verdict}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Altman Z</div>
                  <div className="text-xl font-semibold tabular-nums text-white mt-0.5">
                    {valuation.altman.zScore.toFixed(2)}
                  </div>
                  <div className="text-xs text-slate-400">{valuation.altman.zone}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Beneish M</div>
                  <div className="text-xl font-semibold tabular-nums text-white mt-0.5">
                    {valuation.beneish.mScore.toFixed(2)}
                  </div>
                  <div className="text-xs text-[#10B981]">{valuation.beneish.riskFlag}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowPiotroski((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#3B82F6] cursor-pointer"
              >
                {showPiotroski ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                {showPiotroski ? "Hide 9-point Piotroski audit" : "Inspect 9-point Piotroski audit"}
              </button>

              {showPiotroski && (
                <div className="divide-y divide-white/[0.06]">
                  {valuation.piotroski.criteria.map((c) => (
                    <div key={c.code} className="py-2 flex items-center justify-between text-xs">
                      <span className="text-slate-300">{c.label}</span>
                      <span className="flex items-center gap-2 font-mono-num text-slate-400">
                        {c.currentValue}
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
      </aside>
    </div>
  );
}
