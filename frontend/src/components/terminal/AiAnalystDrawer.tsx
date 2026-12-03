"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { FileText, Send, ShieldAlert, ShieldCheck, Sparkles, X } from "lucide-react";
import { api } from "@/lib/api";
import type { FilingParagraph, RagQueryResponse } from "@/lib/types";

interface AiAnalystDrawerProps {
  ticker: string;
  open: boolean;
  pendingPrompt: string | null;
  onConsumedPrompt: () => void;
  onClose: () => void;
}

const PROMPT_CHIPS = [
  { label: "Red flags", query: "Scan latest earnings call for red flags" },
  { label: "Tone shift", query: "Compare Q3 vs Q4 management tone" },
  { label: "Guidance changes", query: "Summarize guidance & capex changes" },
];

interface HistoryItem {
  id: string;
  question: string;
  response: RagQueryResponse;
}

export function AiAnalystDrawer({
  ticker,
  open,
  pendingPrompt,
  onConsumedPrompt,
  onClose,
}: AiAnalystDrawerProps) {
  const [filings, setFilings] = useState<FilingParagraph[]>([]);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [highlightedParagraphId, setHighlightedParagraphId] = useState<string | null>(null);
  const paragraphRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    let cancelled = false;
    setHistory([]);
    setHighlightedParagraphId(null);

    api
      .getFilings(ticker)
      .then((docs) => {
        if (!cancelled) setFilings(docs);
      })
      .catch(() => {
        if (!cancelled) setFilings([]);
      });

    return () => {
      cancelled = true;
    };
  }, [ticker]);

  const handleAsk = useCallback(
    async (promptText: string) => {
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
    },
    [ticker, asking]
  );

  // Dispatch any prompt triggered from the Filings & AI tab
  useEffect(() => {
    if (open && pendingPrompt) {
      handleAsk(pendingPrompt);
      onConsumedPrompt();
    }
  }, [open, pendingPrompt, handleAsk, onConsumedPrompt]);

  // Escape closes the slide-over drawer
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const handleCitationClick = (citationTag: string) => {
    const match = filings.find((p) => p.citation_tag === citationTag);
    if (!match) return;
    setHighlightedParagraphId(match.id);
    setTimeout(() => {
      paragraphRefs.current[match.id]?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="AI Financial Analyst"
        data-testid="ai-analyst-drawer"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:w-[400px] h-full bg-[#12161F] border-l border-white/[0.08] flex flex-col shadow-2xl"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#3B82F6] shrink-0" />
              <h2 className="text-sm font-semibold text-white truncate">
                AI Analyst · <span className="font-mono-num">{ticker}</span>
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-400 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
              Citation-locked to Q1–Q4 &apos;26 &amp; SEC filings
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Analyst"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Prompt Chips */}
        <div className="px-5 py-3 border-b border-white/[0.08] flex flex-wrap gap-2">
          {PROMPT_CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              disabled={asking}
              onClick={() => handleAsk(chip.query)}
              data-testid={`rag-chip-${chip.label.toLowerCase().replace(/\s+/g, "-")}`}
              className="rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] px-3 py-1.5 text-xs font-medium text-slate-200 transition cursor-pointer disabled:opacity-50"
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Conversation Feed */}
        <div className="flex-1 overflow-y-auto terminal-scroll px-5 py-4 space-y-5">
          {history.length === 0 ? (
            <div className="py-6 space-y-2">
              <p className="text-sm font-medium text-slate-200">
                Ask anything disclosed in {ticker}&apos;s filings.
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Every claim carries a clickable citation tag. Absent metrics strictly return{" "}
                <span className="text-slate-200">&ldquo;Not disclosed in indexed filings.&rdquo;</span>
              </p>
            </div>
          ) : (
            history.map((item) => (
              <div key={item.id} className="space-y-3">
                <div className="flex justify-end">
                  <div className="rounded-xl bg-[#3B82F6]/15 px-3.5 py-2 text-xs text-slate-100 max-w-[88%]">
                    {item.question}
                  </div>
                </div>

                <div data-testid="rag-answer-card" className="space-y-3">
                  {item.response.not_disclosed ? (
                    <div
                      data-testid="rag-not-disclosed"
                      className="flex items-start gap-2.5 text-xs text-slate-300 border-l-2 border-[#F43F5E] pl-3 py-1"
                    >
                      <ShieldAlert className="w-4 h-4 text-[#F43F5E] shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-white">
                          Not disclosed in indexed filings.
                        </div>
                        <p className="text-slate-400 mt-0.5">
                          No matching figure exists in {ticker}&apos;s indexed documents.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {item.response.claims.map((claim, idx) => (
                        <div
                          key={idx}
                          className="text-xs text-slate-300 leading-relaxed border-l-2 border-white/15 pl-3 space-y-1.5"
                        >
                          <p>{claim.text.replace(/\*\*/g, "")}</p>
                          <div className="flex flex-wrap gap-1.5">
                            {claim.citations.map((tag) => (
                              <button
                                key={tag}
                                type="button"
                                onClick={() => handleCitationClick(tag)}
                                data-testid="rag-citation-pill"
                                className="inline-flex items-center rounded bg-[#3B82F6]/15 hover:bg-[#3B82F6] px-2 py-0.5 font-mono-num text-[11px] font-medium text-[#3B82F6] hover:text-white transition cursor-pointer"
                              >
                                {tag}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {asking && (
            <div className="text-xs text-slate-400 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#3B82F6] animate-pulse" />
              Checking indexed filings...
            </div>
          )}
        </div>

        {/* Highlighted Source Paragraph Viewer */}
        <div className="h-[210px] shrink-0 border-t border-white/[0.08] bg-[#0B0E14] flex flex-col">
          <div className="px-5 py-2.5 border-b border-white/[0.06] flex items-center justify-between text-[11px] font-medium text-slate-400">
            <span className="flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-500" />
              Source Excerpts ({filings.length})
            </span>
            {highlightedParagraphId && (
              <span className="text-[#10B981]">Citation Highlighted</span>
            )}
          </div>
          <div
            data-testid="rag-source-viewer"
            className="flex-1 overflow-y-auto terminal-scroll px-4 py-3 space-y-2.5"
          >
            {filings.map((para) => {
              const isHighlighted = para.id === highlightedParagraphId;
              return (
                <div
                  key={para.id}
                  ref={(el) => {
                    paragraphRefs.current[para.id] = el;
                  }}
                  data-paragraph-id={para.id}
                  data-highlighted={isHighlighted ? "true" : "false"}
                  className={`rounded-lg p-3 transition-all ${
                    isHighlighted
                      ? "bg-[#3B82F6]/15 border border-[#3B82F6]/60 citation-flash"
                      : "bg-[#12161F] border border-transparent"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                    <span className="font-mono-num font-medium text-[#3B82F6]">
                      {para.citation_tag}
                    </span>
                    <span className="text-slate-500 truncate">{para.speaker}</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{para.content}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk(question);
          }}
          className="p-4 border-t border-white/[0.08] flex items-center gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={`Ask about ${ticker} filings...`}
            data-testid="rag-question-input"
            className="flex-1 rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#3B82F6]"
          />
          <button
            type="submit"
            disabled={asking || !question.trim()}
            aria-label="Send question"
            data-testid="rag-submit-btn"
            className="p-2 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-40 text-white transition cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </aside>
    </div>
  );
}
