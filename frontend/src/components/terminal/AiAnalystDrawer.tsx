"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  FileText,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import type { FilingParagraph, RagQueryResponse } from "@/lib/types";

interface AiAnalystDrawerProps {
  ticker: string;
  open: boolean;
  onClose: () => void;
}

const PROMPT_CHIPS = [
  "Scan latest earnings call for red flags",
  "Compare Q3 vs Q4 management tone",
  "Summarize guidance & capex changes",
];

interface HistoryItem {
  id: string;
  question: string;
  response: RagQueryResponse;
}

export function AiAnalystDrawer({ ticker, open, onClose }: AiAnalystDrawerProps) {
  const [filings, setFilings] = useState<FilingParagraph[]>([]);
  const [loadingFilings, setLoadingFilings] = useState(false);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [highlightedParagraphId, setHighlightedParagraphId] = useState<string | null>(null);
  const [activeDocTab, setActiveDocTab] = useState<"chat" | "filings">("chat");
  const paragraphRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    let cancelled = false;
    setLoadingFilings(true);
    setHistory([]);
    setHighlightedParagraphId(null);

    api
      .getFilings(ticker)
      .then((docs) => {
        if (!cancelled) setFilings(docs);
      })
      .catch(() => {
        if (!cancelled) setFilings([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingFilings(false);
      });

    return () => {
      cancelled = true;
    };
  }, [ticker]);

  const handleAsk = async (promptText: string) => {
    const q = promptText.trim();
    if (!q || asking) return;
    setAsking(true);
    setQuestion("");
    try {
      const res = await api.queryAnalyst(ticker, q);
      setHistory((prev) => [
        ...prev,
        { id: `${Date.now()}-${Math.random()}`, question: q, response: res },
      ]);
      // Automatically focus the first cited paragraph in the source viewer below
      if (res.citations.length > 0) {
        setHighlightedParagraphId(res.citations[0].paragraph_id);
      } else {
        setHighlightedParagraphId(null);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Query failed";
      setHistory((prev) => [
        ...prev,
        {
          id: `${Date.now()}-err`,
          question: q,
          response: {
            ticker,
            question: q,
            grounded: true,
            not_disclosed: true,
            answer_markdown: `Error querying filings: ${msg}`,
            claims: [],
            citations: [],
            retrieved_paragraphs: [],
            system_guardrail: "",
          },
        },
      ]);
    } finally {
      setAsking(false);
    }
  };

  const handleCitationClick = (citationTag: string) => {
    const match = filings.find((p) => p.citation_tag === citationTag);
    if (!match) return;
    setHighlightedParagraphId(match.id);
    // Scroll the source filing paragraph smoothly into view in the Source Inspector below
    setTimeout(() => {
      const el = paragraphRefs.current[match.id];
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 60);
  };

  if (!open) return null;

  return (
    <aside
      aria-label="AI for Finance Citation-Locked Analyst"
      data-testid="ai-analyst-drawer"
      className="w-full xl:w-[410px] shrink-0 border-l border-slate-800/90 bg-[#0B111E] flex flex-col h-[calc(100vh-56px)] sticky top-14 overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2 bg-[#0E1627]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#5C9CE6]/15 border border-[#5C9CE6]/40 text-[#7CB5F5] flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="text-xs font-extrabold tracking-tight text-white truncate">
                AI for Finance
              </h2>
              <span className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#5C9CE6]/20 text-[#8BC0F7]">
                {ticker}
              </span>
            </div>
            <div className="flex items-center gap-1 text-[10px] text-emerald-400 font-semibold">
              <ShieldCheck className="w-3 h-3 shrink-0" />
              Zero-Hallucination Citation-Locked RAG
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI Analyst drawer"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* View Switcher (Mobile/Compact convenience while keeping split view visible) */}
      <div className="px-3 py-2 border-b border-slate-800/80 bg-[#0A101C] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveDocTab("chat")}
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
              activeDocTab === "chat"
                ? "bg-[#5C9CE6] text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Analyst + Sources
          </button>
          <button
            type="button"
            onClick={() => setActiveDocTab("filings")}
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
              activeDocTab === "filings"
                ? "bg-[#5C9CE6] text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Full Filings ({filings.length})
          </button>
        </div>
        <span className="text-[10px] text-slate-500 font-mono-num">Q1–Q4 &apos;26 • 10-K/Q</span>
      </div>

      {activeDocTab === "chat" ? (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Upper Half: Prompt Chips & Grounded Answers */}
          <div className="flex-1 overflow-y-auto terminal-scroll p-3.5 space-y-3.5">
            {/* One-Click Prompt Chips */}
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#5C9CE6]" />
                One-Click Filing Audits
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PROMPT_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={asking}
                    onClick={() => handleAsk(chip)}
                    data-testid={`rag-chip-${chip.slice(0, 12).replace(/\s+/g, "-").toLowerCase()}`}
                    className="text-left text-[11px] font-semibold rounded-lg bg-[#131D31] hover:bg-[#1A2844] border border-slate-700/80 hover:border-[#5C9CE6]/60 text-slate-200 px-2.5 py-1.5 transition cursor-pointer disabled:opacity-50"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            {history.length === 0 ? (
              <div className="rounded-xl bg-[#0F1624] border border-slate-800/90 p-4 space-y-2">
                <p className="text-xs font-semibold text-slate-200">
                  Strictly Grounded Filing Assistant for <span className="text-[#7CB5F5]">{ticker}</span>
                </p>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Click any audit chip above or ask a question below. Every number is locked to an
                  inline citation like{" "}
                  <code className="font-mono-num text-[#8BC0F7]">[Transcript Q3 &apos;26, ¶14]</code>.
                  Metrics absent from indexed filings strictly return{" "}
                  <span className="text-amber-300 font-semibold">
                    &ldquo;Not disclosed in indexed filings.&rdquo;
                  </span>
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {history.map((item) => (
                  <div key={item.id} className="space-y-2">
                    {/* User question bubble */}
                    <div className="flex justify-end">
                      <div className="rounded-xl rounded-br-sm bg-[#1B2B46] border border-[#5C9CE6]/30 px-3 py-2 text-xs font-medium text-white max-w-[90%]">
                        {item.question}
                      </div>
                    </div>

                    {/* Grounded Analyst Answer */}
                    <div
                      data-testid="rag-answer-card"
                      className="rounded-xl bg-[#0F1624] border border-slate-800 p-3.5 space-y-2.5"
                    >
                      {item.response.not_disclosed ? (
                        <div
                          data-testid="rag-not-disclosed"
                          className="rounded-lg bg-amber-500/10 border border-amber-500/40 p-3 flex items-start gap-2.5"
                        >
                          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          <div>
                            <div className="text-xs font-bold text-amber-300">
                              Not disclosed in indexed filings.
                            </div>
                            <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                              Anti-hallucination guardrail active: requested metric/timeframe was
                              not found in {ticker}&apos;s indexed transcripts or SEC filings.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between text-[10px] font-bold text-emerald-400">
                            <span className="flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              VERIFIED AGAINST {item.response.citations.length} SOURCE PARAGRAPH
                              {item.response.citations.length === 1 ? "" : "S"}
                            </span>
                            <span className="text-slate-500">Click citation to inspect ↓</span>
                          </div>

                          <div className="space-y-2.5">
                            {item.response.claims.map((claim, cIdx) => {
                              const borderTone =
                                claim.sentiment === "warning"
                                  ? "border-l-rose-500"
                                  : claim.sentiment === "cautious"
                                  ? "border-l-amber-400"
                                  : claim.sentiment === "positive"
                                  ? "border-l-emerald-400"
                                  : "border-l-[#5C9CE6]";
                              return (
                                <div
                                  key={cIdx}
                                  className={`border-l-2 ${borderTone} pl-2.5 py-0.5 text-[11.5px] text-slate-200 leading-relaxed`}
                                >
                                  {claim.sentiment === "warning" && (
                                    <AlertTriangle className="w-3 h-3 text-rose-400 inline mr-1 -mt-0.5" />
                                  )}
                                  <span>{claim.text.replace(/\*\*/g, "")}</span>{" "}
                                  <span className="inline-flex flex-wrap gap-1 mt-1">
                                    {claim.citations.map((tag) => (
                                      <button
                                        key={tag}
                                        type="button"
                                        onClick={() => handleCitationClick(tag)}
                                        data-testid="rag-citation-pill"
                                        className="inline-flex items-center rounded bg-[#5C9CE6]/20 hover:bg-[#5C9CE6] border border-[#5C9CE6]/50 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#8BC0F7] hover:text-white transition cursor-pointer"
                                      >
                                        {tag}
                                      </button>
                                    ))}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {asking && (
              <div className="rounded-xl bg-[#0F1624] border border-slate-800 p-3 flex items-center gap-2 text-xs text-[#7CB5F5]">
                <span className="w-2 h-2 rounded-full bg-[#5C9CE6] animate-ping" />
                Retrieving indexed paragraphs &amp; verifying citations...
              </div>
            )}
          </div>

          {/* Lower Docked Pane: Highlighted Source Filings Inspector */}
          <div className="h-[225px] shrink-0 border-t border-slate-800 bg-[#080D17] flex flex-col">
            <div className="px-3.5 py-2 border-b border-slate-800/80 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <span className="flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#5C9CE6]" />
                Indexed Filing Source Viewer ({filings.length} ¶)
              </span>
              {highlightedParagraphId && (
                <span className="text-emerald-400">Citation Highlighted</span>
              )}
            </div>
            <div
              data-testid="rag-source-viewer"
              className="flex-1 overflow-y-auto terminal-scroll p-2.5 space-y-2"
            >
              {loadingFilings ? (
                <div className="text-xs text-slate-500 p-2">Loading indexed transcripts...</div>
              ) : (
                filings.map((para) => {
                  const isHighlighted = para.id === highlightedParagraphId;
                  return (
                    <div
                      key={para.id}
                      ref={(el) => {
                        paragraphRefs.current[para.id] = el;
                      }}
                      data-paragraph-id={para.id}
                      data-highlighted={isHighlighted ? "true" : "false"}
                      className={`rounded-lg border p-2.5 transition-all ${
                        isHighlighted
                          ? "bg-[#5C9CE6]/15 border-[#5C9CE6] ring-1 ring-[#5C9CE6]/60 citation-flash"
                          : "bg-[#0E1525]/80 border-slate-800/80 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-mono-num text-[10px] font-bold text-[#8BC0F7]">
                          {para.citation_tag}
                        </span>
                        <span className="text-[10px] text-slate-400 truncate">
                          {para.speaker}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        {para.content}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Full Filings Reader Tab */
        <div className="flex-1 overflow-y-auto terminal-scroll p-3.5 space-y-2.5">
          {filings.map((para) => (
            <div
              key={para.id}
              className="rounded-xl bg-[#0F1624] border border-slate-800 p-3.5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-[11px] font-bold text-[#8BC0F7]">
                  {para.citation_tag}
                </span>
                <span className="text-[10px] text-slate-400">{para.published_at}</span>
              </div>
              <div className="text-xs font-bold text-white">
                {para.section_title} — <span className="text-slate-400 font-medium">{para.speaker}</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{para.content}</p>
            </div>
          ))}
        </div>
      )}

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAsk(question);
        }}
        className="p-3 border-t border-slate-800 bg-[#0E1627] flex items-center gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={`Ask ${ticker} filings (e.g., gross margin, capex, risks)...`}
          data-testid="rag-question-input"
          className="flex-1 rounded-lg bg-[#080C15] border border-slate-700 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#5C9CE6]"
        />
        <button
          type="submit"
          disabled={asking || !question.trim()}
          aria-label="Submit AI analyst question"
          data-testid="rag-submit-btn"
          className="p-2 rounded-lg bg-[#5C9CE6] hover:bg-[#498AD8] disabled:opacity-50 text-white transition cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </aside>
  );
}
