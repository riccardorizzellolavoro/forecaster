"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FileText,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import {
  askLocalOrByokAnalyst,
  extractTextFromDroppedFile,
  getAllFilingsForSymbol,
  type AnalystResponse,
  type LocalFilingParagraph,
  type TerminalContextSnapshot,
} from "@/lib/ai/analyst";
import { localDb, type AppSettings } from "@/lib/db";

interface AiAnalystDrawerProps {
  symbol: string;
  open: boolean;
  settings: AppSettings;
  terminalContext?: TerminalContextSnapshot;
  onOpenSettings: () => void;
  onClose: () => void;
}

const PROMPT_CHIPS = [
  "Terminal-wide quant briefing",
  "Scan earnings call for red flags",
  "Compare Q3 vs Q4 management tone",
  "Summarize guidance & capex shifts",
];

interface HistoryItem {
  id: string;
  question: string;
  response: AnalystResponse;
}

export function AiAnalystDrawer({
  symbol,
  open,
  settings,
  terminalContext,
  onOpenSettings,
  onClose,
}: AiAnalystDrawerProps) {
  const [filings, setFilings] = useState<LocalFilingParagraph[]>([]);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  const paragraphRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadFilings = useCallback(() => {
    getAllFilingsForSymbol(symbol).then(setFilings).catch(() => {});
  }, [symbol]);

  useEffect(() => {
    loadFilings();
    setHistory([]);
    setHighlightedId(null);
    setImportNotice(null);
  }, [loadFilings]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const handleAsk = useCallback(
    async (promptText: string) => {
      const q = promptText.trim();
      if (!q || asking) return;
      setAsking(true);
      setQuestion("");
      try {
        const res = await askLocalOrByokAnalyst(symbol, q, settings, terminalContext);
        setHistory((prev) => [
          ...prev,
          { id: `${Date.now()}-${Math.random()}`, question: q, response: res },
        ]);
        const firstTag = res.claims[0]?.citations[0];
        if (firstTag) {
          const match = filings.find((f) => f.citationTag === firstTag);
          if (match) setHighlightedId(match.id);
        }
      } finally {
        setAsking(false);
      }
    },
    [symbol, settings, terminalContext, asking, filings]
  );

  const handleCitationClick = (tag: string) => {
    const match = filings.find((f) => f.citationTag === tag);
    if (!match) return;
    setHighlightedId(match.id);
    setTimeout(() => {
      paragraphRefs.current[match.id]?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);
  };

  const handleFiles = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    try {
      const text = await extractTextFromDroppedFile(file);
      await localDb.importFilingDocument(symbol, file.name, text);
      await loadFilings();
      setImportNotice(`Indexed "${file.name}" into local SQLite FTS5.`);
    } catch {
      setImportNotice("Could not read dropped file.");
    }
  };

  if (!open) return null;

  const providerLabel =
    settings.aiProvider === "ollama"
      ? `Ollama · ${settings.ollamaModel}`
      : settings.aiProvider === "openai"
      ? `BYOK · ${settings.openaiModel}`
      : "Local SQLite FTS5 RAG";

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Citation-Locked AI Analyst"
        data-testid="ai-analyst-drawer"
        onClick={(e) => e.stopPropagation()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`w-full sm:w-[420px] h-full bg-[#12161F] border-l flex flex-col shadow-2xl transition-colors ${
          dragActive ? "border-[#3B82F6]" : "border-white/[0.08]"
        }`}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#3B82F6] shrink-0" />
              <h2 className="text-sm font-semibold text-white truncate">
                AI Analyst · <span className="font-mono-num">{symbol}</span>
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-400 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
              {providerLabel}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Import PDF or TXT filing"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
            >
              <Upload className="w-4 h-4" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.pdf"
              onChange={(e) => handleFiles(e.target.files)}
              className="hidden"
            />
            <button
              type="button"
              onClick={onOpenSettings}
              title="AI Settings (Ollama / BYOK)"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI Analyst"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* One-Click Prompt Chips */}
        <div className="px-5 py-3 border-b border-white/[0.08] flex flex-wrap gap-1.5">
          {PROMPT_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={asking}
              onClick={() => handleAsk(chip)}
              data-testid={`rag-chip-${chip.slice(0, 12).toLowerCase().replace(/\s+/g, "-")}`}
              className="rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] px-3 py-1 text-[11px] font-medium text-slate-200 transition cursor-pointer"
            >
              {chip}
            </button>
          ))}
        </div>

        {importNotice && (
          <div className="px-5 py-2 bg-[#10B981]/10 border-b border-[#10B981]/20 text-xs text-[#10B981]">
            {importNotice}
          </div>
        )}

        {/* Chat History */}
        <div className="flex-1 overflow-y-auto terminal-scroll px-5 py-4 space-y-4">
          {history.length === 0 ? (
            <div className="py-4 space-y-2.5">
              <p className="text-sm font-medium text-slate-200">
                Strictly Grounded Local Filing Analyst
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Every claim includes a clickable citation like{" "}
                <code className="font-mono-num text-[#3B82F6]">[Transcript Q3 &apos;26, ¶14]</code>.
                Drag and drop any PDF or TXT filing directly into this drawer to index it locally in
                SQLite FTS5.
              </p>
            </div>
          ) : (
            history.map((item) => (
              <div key={item.id} className="space-y-3">
                <div className="flex justify-end">
                  <div className="rounded-xl bg-[#3B82F6]/15 px-3.5 py-2 text-xs text-slate-100 max-w-[90%]">
                    {item.question}
                  </div>
                </div>
                <div data-testid="rag-answer-card" className="space-y-2.5">
                  <div className="text-[10px] text-slate-500">{item.response.providerUsed}</div>
                  {item.response.notDisclosed ? (
                    <div
                      data-testid="rag-not-disclosed"
                      className="flex items-start gap-2 text-xs text-slate-300 border-l-2 border-[#F43F5E] pl-3 py-1"
                    >
                      <ShieldAlert className="w-4 h-4 text-[#F43F5E] shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-white">
                          Not disclosed in indexed filings.
                        </div>
                      </div>
                    </div>
                  ) : (
                    item.response.claims.map((claim, idx) => (
                      <div
                        key={idx}
                        className="text-xs text-slate-300 leading-relaxed border-l-2 border-white/15 pl-3 space-y-1.5"
                      >
                        <p>{claim.text}</p>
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
                    ))
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Highlighted Local Filings Viewer */}
        <div className="h-[210px] shrink-0 border-t border-white/[0.08] bg-[#0B0E14] flex flex-col">
          <div className="px-5 py-2 border-b border-white/[0.06] flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-500" />
              SQLite Filings ({filings.length} ¶ · Drop PDF/TXT)
            </span>
            {highlightedId && <span className="text-[#10B981]">Citation Highlighted</span>}
          </div>
          <div
            data-testid="rag-source-viewer"
            className="flex-1 overflow-y-auto terminal-scroll px-4 py-3 space-y-2.5"
          >
            {filings.map((para) => {
              const isHighlighted = para.id === highlightedId;
              return (
                <div
                  key={para.id}
                  ref={(el) => {
                    paragraphRefs.current[para.id] = el;
                  }}
                  data-highlighted={isHighlighted ? "true" : "false"}
                  className={`rounded-lg p-3 transition-all ${
                    isHighlighted
                      ? "bg-[#3B82F6]/15 border border-[#3B82F6]/60 citation-flash"
                      : "bg-[#12161F] border border-transparent"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                    <span className="font-mono-num font-medium text-[#3B82F6]">
                      {para.citationTag}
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
            placeholder={`Ask ${symbol} filings (strict citations)...`}
            data-testid="rag-question-input"
            className="flex-1 rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#3B82F6]"
          />
          <button
            type="submit"
            disabled={asking || !question.trim()}
            aria-label="Submit question"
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
