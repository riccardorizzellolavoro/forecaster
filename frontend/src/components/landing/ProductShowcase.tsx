"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bot,
  Calculator,
  CalendarRange,
  Check,
  FileText,
  Flame,
  LineChart,
  PlayCircle,
  Radar,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";

type TabId = "seasonality" | "fair_value" | "cot_insiders" | "ai_transcript";

const SAMPLE_MODELS = [
  { id: "dcf", name: "Discounted Cash Flow (2-Stage DCF)", fv: 294.4 },
  { id: "eva", name: "Economic Value Added (EVA)", fv: 281.2 },
  { id: "lynch", name: "Peter Lynch Fair Value (PEG=1)", fv: 268.8 },
];

export function ProductShowcase() {
  const [activeTab, setActiveTab] = useState<TabId>("seasonality");
  const [enabledPreviewModels, setEnabledPreviewModels] = useState<string[]>([
    "dcf",
    "eva",
    "lynch",
  ]);
  const [highlightedCitation, setHighlightedCitation] = useState<boolean>(false);

  const togglePreviewModel = (id: string) => {
    setEnabledPreviewModels((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((x) => x !== id)
          : prev
        : [...prev, id]
    );
  };

  const selectedModels = SAMPLE_MODELS.filter((m) => enabledPreviewModels.includes(m.id));
  const avgFv =
    selectedModels.reduce((acc, m) => acc + m.fv, 0) / Math.max(selectedModels.length, 1);
  const samplePrice = 248.5;
  const upsidePct = ((avgFv - samplePrice) / samplePrice) * 100;

  const tabs: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: "seasonality", label: "Seasonality", icon: <CalendarRange className="w-4 h-4" /> },
    { id: "fair_value", label: "Fair Value", icon: <Calculator className="w-4 h-4" /> },
    { id: "cot_insiders", label: "COT & Insiders", icon: <Radar className="w-4 h-4" /> },
    { id: "ai_transcript", label: "AI Transcript Analyzer", icon: <Bot className="w-4 h-4" /> },
  ];

  return (
    <>
      {/* Below-the-Fold Interactive Product Showcase */}
      <section
        id="whats-forecaster"
        className="w-full bg-[#0A0F1A] border-t border-slate-800/80 py-20 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-3xl mx-auto">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#5C9CE6]/15 border border-[#5C9CE6]/30 px-3 py-1 text-xs font-bold text-[#7CB5F5] uppercase tracking-wider">
              <LineChart className="w-3.5 h-3.5" />
              What&apos;s Forecaster
            </span>
            <h2 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Four institutional engines unified in one blazing-fast terminal
            </h2>
            <p className="mt-3 text-slate-400 text-base">
              Eliminate guesswork by combining multi-decade quantitative seasonality, transparent
              accounting valuation, CFTC smart-money positioning, and citation-locked AI transcript audits.
            </p>
          </div>

          {/* Interactive Tab Bar */}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-2">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition cursor-pointer ${
                    active
                      ? "bg-[#5C9CE6] text-white shadow-lg shadow-[#5C9CE6]/25"
                      : "bg-[#11192B] text-slate-300 border border-slate-800 hover:border-slate-600 hover:text-white"
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Showcase Preview Panel */}
          <div className="mt-8 rounded-2xl bg-[#0F1624] border border-slate-800 shadow-2xl overflow-hidden">
            {activeTab === "seasonality" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 p-6 sm:p-10 items-center">
                <div className="lg:col-span-5 space-y-4">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-400">
                    <TrendingUp className="w-4 h-4" />
                    30-Year Detrended Cycle Engine
                  </div>
                  <h3 className="text-2xl font-extrabold text-white">
                    Spot high-probability seasonal windows before the crowd
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Forecaster removes secular bull/bear drift year-by-year to reveal pure 10Y, 20Y,
                    and 30Y calendar cycles. Drag-select any date range (like Nov 15 – Dec 31) to
                    audit exact historical win rates, average returns, and max intra-window drawdowns.
                  </p>
                  <div className="grid grid-cols-3 gap-3 pt-2">
                    <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3">
                      <div className="text-[11px] text-slate-400">Nov 15–Dec 31 Win</div>
                      <div className="font-mono-num text-xl font-extrabold text-emerald-400 mt-0.5">
                        85.0%
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3">
                      <div className="text-[11px] text-slate-400">20Y Avg Return</div>
                      <div className="font-mono-num text-xl font-extrabold text-[#5C9CE6] mt-0.5">
                        +6.84%
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3">
                      <div className="text-[11px] text-slate-400">Avg Max DD</div>
                      <div className="font-mono-num text-xl font-extrabold text-amber-400 mt-0.5">
                        -3.12%
                      </div>
                    </div>
                  </div>
                  <Link
                    href="/terminal/seasonality/AAPL"
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-[#7CB5F5] hover:text-white pt-2"
                  >
                    Open Interactive Seasonality Engine
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                </div>

                {/* Stylized SVG Seasonal Curve Preview */}
                <div className="lg:col-span-7 rounded-xl bg-[#090D16] border border-slate-800 p-5">
                  <div className="flex items-center justify-between text-xs mb-3">
                    <span className="font-bold text-white">AAPL • Detrended 10Y / 20Y / 30Y Overlay</span>
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="flex items-center gap-1 text-[#5C9CE6]">
                        <span className="w-2.5 h-0.5 bg-[#5C9CE6]" /> 10Y
                      </span>
                      <span className="flex items-center gap-1 text-emerald-400">
                        <span className="w-2.5 h-0.5 bg-emerald-400" /> 20Y
                      </span>
                      <span className="flex items-center gap-1 text-amber-400">
                        <span className="w-2.5 h-0.5 bg-amber-400" /> 30Y
                      </span>
                    </div>
                  </div>
                  <svg viewBox="0 0 600 220" className="w-full h-52">
                    {/* Shaded Nov 15 - Dec 31 selected window */}
                    <rect x="512" y="16" width="76" height="176" fill="rgba(16, 185, 129, 0.14)" stroke="rgba(16, 185, 129, 0.45)" strokeDasharray="3 3" />
                    <text x="550" y="30" textAnchor="middle" fill="#34D399" fontSize="10" fontWeight="700">Nov 15–Dec 31</text>
                    {/* Grid lines */}
                    {[40, 85, 130, 175].map((y) => (
                      <line key={y} x1="16" y1={y} x2="588" y2={y} stroke="#1E293B" strokeWidth="1" />
                    ))}
                    {/* 30Y curve */}
                    <path
                      d="M 16 140 C 80 120, 130 148, 195 112 C 260 80, 315 118, 375 94 C 435 72, 475 98, 512 82 L 588 38"
                      fill="none" stroke="#F59E0B" strokeWidth="2" strokeDasharray="5 4" opacity="0.85"
                    />
                    {/* 20Y curve */}
                    <path
                      d="M 16 136 C 85 108, 145 138, 210 96 C 275 68, 330 105, 390 80 C 445 60, 480 86, 512 68 L 588 26"
                      fill="none" stroke="#10B981" strokeWidth="2.5"
                    />
                    {/* 10Y curve */}
                    <path
                      d="M 16 130 C 80 95, 140 130, 215 84 C 280 54, 340 96, 398 70 C 450 48, 482 76, 512 56 L 588 20"
                      fill="none" stroke="#5C9CE6" strokeWidth="2.5"
                    />
                    {/* Month labels */}
                    {["Jan", "Mar", "May", "Jul", "Sep", "Nov", "Dec"].map((m, idx) => (
                      <text key={m} x={24 + idx * 91} y="208" fill="#64748B" fontSize="10">
                        {m}
                      </text>
                    ))}
                  </svg>
                </div>
              </div>
            )}

            {activeTab === "fair_value" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 p-6 sm:p-10 items-center">
                <div className="lg:col-span-5 space-y-4">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#7CB5F5]">
                    <Calculator className="w-4 h-4" />
                    Deterministic Multi-Model Valuation
                  </div>
                  <h3 className="text-2xl font-extrabold text-white">
                    Toggle DCF, EVA &amp; Peter Lynch in real time — zero black boxes
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Every intrinsic value is backed by transparent audited formulas alongside
                    Piotroski F-Score (0–9), Altman Z-Score bankruptcy distance, and Beneish M-Score
                    earnings manipulation checks. Try toggling models right here:
                  </p>
                  <div className="space-y-2.5 pt-1">
                    {SAMPLE_MODELS.map((m) => {
                      const checked = enabledPreviewModels.includes(m.id);
                      return (
                        <label
                          key={m.id}
                          className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 cursor-pointer transition ${
                            checked
                              ? "bg-[#5C9CE6]/10 border-[#5C9CE6]/50 text-white"
                              : "bg-slate-900/60 border-slate-800 text-slate-400"
                          }`}
                        >
                          <span className="flex items-center gap-2.5 text-xs font-semibold">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => togglePreviewModel(m.id)}
                              className="accent-[#5C9CE6] w-4 h-4 rounded"
                            />
                            {m.name}
                          </span>
                          <span className="font-mono-num text-xs font-bold text-emerald-400">
                            ${m.fv.toFixed(2)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  <Link
                    href="/terminal/valuation/AAPL"
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-[#7CB5F5] hover:text-white pt-1"
                  >
                    Launch Full Valuation &amp; Quality Engine
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                </div>

                <div className="lg:col-span-7 rounded-xl bg-[#090D16] border border-slate-800 p-6 space-y-5">
                  <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
                    <div>
                      <div className="text-xs text-slate-400">Live Composite Fair Value (AAPL)</div>
                      <div className="font-mono-num text-4xl font-black text-white mt-1">
                        ${avgFv.toFixed(2)}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="inline-flex items-center rounded-full bg-emerald-500/15 border border-emerald-500/40 px-3 py-1 text-xs font-bold text-emerald-400">
                        +{upsidePct.toFixed(1)}% Undervalued vs ${samplePrice.toFixed(2)}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-xl bg-[#0F1624] border border-slate-800 p-4">
                      <div className="text-[11px] text-slate-400">Piotroski F-Score</div>
                      <div className="font-mono-num text-2xl font-black text-emerald-400 mt-1">9 / 9</div>
                      <div className="text-[11px] text-emerald-300/80 mt-0.5">Strong Quality</div>
                    </div>
                    <div className="rounded-xl bg-[#0F1624] border border-slate-800 p-4">
                      <div className="text-[11px] text-slate-400">Altman Z-Score</div>
                      <div className="font-mono-num text-2xl font-black text-[#5C9CE6] mt-1">10.22</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">Safe Zone (&gt;2.99)</div>
                    </div>
                    <div className="rounded-xl bg-[#0F1624] border border-slate-800 p-4">
                      <div className="text-[11px] text-slate-400">Beneish M-Score</div>
                      <div className="font-mono-num text-2xl font-black text-emerald-400 mt-1">-2.54</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">Clean Accounting</div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "cot_insiders" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 p-6 sm:p-10 items-center">
                <div className="lg:col-span-5 space-y-4">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400">
                    <Radar className="w-4 h-4" />
                    Smart Money Intelligence
                  </div>
                  <h3 className="text-2xl font-extrabold text-white">
                    Follow Commercial Hedgers, C-Suite Cluster Buys &amp; Congress
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Track weekly CFTC Commitment of Traders net positioning with 52-week extreme
                    percentile alerts across Gold, Crude Oil, S&amp;P 500, Euro FX, and CME Bitcoin—paired
                    with SEC Form 4 executive cluster buys and US Congressional PTR disclosures.
                  </p>
                  <Link
                    href="/terminal/smart-money"
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-[#7CB5F5] hover:text-white pt-1"
                  >
                    Inspect Live Smart Money Dashboard
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                </div>

                <div className="lg:col-span-7 space-y-3">
                  {[
                    { code: "CL=F", name: "WTI Crude Oil (NYMEX)", tag: "Bullish Extreme", pct: 94, tone: "emerald", desc: "Commercial Hedgers accumulating aggressively at 94th 52W pct" },
                    { code: "6E=F", name: "Euro FX Futures (CME)", tag: "Bullish Extreme", pct: 89, tone: "emerald", desc: "Institutional hedgers at 89th percentile net-long" },
                    { code: "AMD", name: "SEC Form 4 Cluster Buy (3 Insiders)", tag: "+10.6% Since Filing", pct: 100, tone: "blue", desc: "CEO Lisa Su, CFO Jean Hu & CTO bought $9.7M combined" },
                  ].map((item) => (
                    <div
                      key={item.code}
                      className="rounded-xl bg-[#090D16] border border-slate-800 p-4 flex items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num text-xs font-bold px-2 py-0.5 rounded bg-slate-800 text-white">
                            {item.code}
                          </span>
                          <span className="text-sm font-bold text-white">{item.name}</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">{item.desc}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                          item.tone === "emerald"
                            ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                            : "bg-[#5C9CE6]/15 text-[#7CB5F5] border border-[#5C9CE6]/30"
                        }`}
                      >
                        {item.tag}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "ai_transcript" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 p-6 sm:p-10 items-center">
                <div className="lg:col-span-5 space-y-4">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#F45B9C]">
                    <ShieldCheck className="w-4 h-4" />
                    Zero-Hallucination Citation-Locked RAG
                  </div>
                  <h3 className="text-2xl font-extrabold text-white">
                    Every single AI figure links directly to the verified SEC filing paragraph
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Unlike generic chatbots that fabricate guidance numbers, Forecaster&apos;s AI
                    Analyst enforces strict inline citations like{" "}
                    <code className="text-[#7CB5F5] font-mono-num">[Transcript Q3 &apos;26, ¶14]</code>.
                    If a metric isn&apos;t in the filings, it replies strictly:{" "}
                    <span className="text-white font-semibold">&ldquo;Not disclosed in indexed filings.&rdquo;</span>
                  </p>
                  <Link
                    href="/terminal"
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-[#7CB5F5] hover:text-white pt-1"
                  >
                    Try the Citation-Locked AI Drawer
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                </div>

                <div className="lg:col-span-7 rounded-xl bg-[#090D16] border border-slate-800 p-5 space-y-4">
                  <div className="text-xs font-semibold text-slate-400 flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-[#5C9CE6]" />
                    AI Analyst Response — Click the citation pill to highlight the exact source text:
                  </div>
                  <div className="rounded-lg bg-[#11192B] border border-slate-800 p-4 text-sm text-slate-200 leading-relaxed">
                    Q3 &apos;26 gross margin printed at <strong className="text-white">46.2%</strong>,
                    pressured by a <strong className="text-white">140 bps FX headwind</strong> and
                    elevated HBM/LPDDR5X wafer pricing, while share repurchases totaled{" "}
                    <strong className="text-white">$24.5 billion</strong>.{" "}
                    <button
                      type="button"
                      onClick={() => setHighlightedCitation(true)}
                      className="inline-flex items-center rounded-md bg-[#5C9CE6]/20 hover:bg-[#5C9CE6]/35 border border-[#5C9CE6]/50 px-2 py-0.5 text-xs font-mono-num font-bold text-[#8BC0F7] transition cursor-pointer"
                    >
                      [Transcript Q3 &apos;26, ¶14]
                    </button>
                  </div>
                  <div
                    className={`rounded-lg border p-4 transition-all ${
                      highlightedCitation
                        ? "bg-[#5C9CE6]/15 border-[#5C9CE6] shadow-lg shadow-[#5C9CE6]/20"
                        : "bg-slate-900/70 border-slate-800"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#7CB5F5] mb-1">
                      <span className="flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5" />
                        SOURCE PARAGRAPH • Transcript Q3 &apos;26, ¶14 — Kevan Parekh (CFO)
                      </span>
                      {highlightedCitation && (
                        <span className="text-emerald-400">VERIFIED MATCH</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      &ldquo;Q3 &apos;26 gross margin printed at 46.2%, pressured by a 140 basis point
                      foreign exchange headwind and elevated high-bandwidth memory (HBM/LPDDR5X)
                      wafer pricing. Capital expenditures in Q3 were $3.1 billion, and we repurchased
                      $24.5 billion of common stock during the quarter.&rdquo;
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* AI for Finance & Tutorials / What's New Anchored Sections */}
      <section
        id="ai-for-finance"
        className="w-full bg-[#07090E] border-t border-slate-800/70 py-16 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="rounded-2xl bg-gradient-to-br from-[#0F172A] to-[#0B101D] border border-slate-800 p-8">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#5C9CE6]">
              <Bot className="w-4 h-4" />
              AI for Finance
            </span>
            <h3 className="mt-3 text-2xl font-extrabold text-white">
              Audit Q1–Q4 transcripts in seconds with zero hallucination risk
            </h3>
            <p className="mt-2.5 text-sm text-slate-400 leading-relaxed">
              Run one-click institutional prompts—Red-Flag Scans, Q3 vs Q4 Management Tone Shifts,
              and Capex/Guidance Change Audits—directly from the persistent terminal drawer.
            </p>
            <ul className="mt-5 space-y-2.5 text-sm text-slate-300">
              {[
                "Paragraph-level pgvector retrieval over 10-K, 10-Q & earnings calls",
                "Inline clickable citations that scroll & flash the exact source paragraph",
                "Hard guardrail: returns 'Not disclosed in indexed filings.' for absent metrics",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div
            id="tutorials"
            className="rounded-2xl bg-gradient-to-br from-[#0F172A] to-[#131120] border border-slate-800 p-8"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-orange-400">
                <Flame className="w-4 h-4 fill-current" />
                Tutorials &amp; What&apos;s New
              </span>
              <span id="whats-new" className="rounded-full bg-[#F45B9C]/15 border border-[#F45B9C]/30 px-2.5 py-0.5 text-[11px] font-bold text-[#F45B9C]">
                v2026.12 Release
              </span>
            </div>
            <h3 className="mt-3 text-2xl font-extrabold text-white">
              Master the Forecaster workflow in under 15 minutes
            </h3>
            <div className="mt-5 space-y-3">
              {[
                { title: "Combining DCF/EVA Upside (>20%) with Piotroski >= 7", duration: "04:18", href: "/terminal/screener" },
                { title: "Drag-Selecting 30-Year Detrended Seasonal Windows", duration: "05:05", href: "/terminal/seasonality/GC=F" },
                { title: "Spotting Commercial Hedger Extremes & Form 4 Clusters", duration: "04:42", href: "/terminal/smart-money" },
              ].map((tut) => (
                <Link
                  key={tut.title}
                  href={tut.href}
                  className="flex items-center justify-between gap-3 rounded-xl bg-slate-900/80 hover:bg-slate-800/90 border border-slate-800 px-4 py-3 transition group"
                >
                  <span className="flex items-center gap-3 text-sm font-semibold text-slate-200 group-hover:text-white">
                    <PlayCircle className="w-4 h-4 text-[#5C9CE6] shrink-0" />
                    {tut.title}
                  </span>
                  <span className="font-mono-num text-xs text-slate-400 shrink-0">{tut.duration}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
