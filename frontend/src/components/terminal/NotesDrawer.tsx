"use client";

import React, { useEffect, useState } from "react";
import { Check, StickyNote, X } from "lucide-react";
import { localDb } from "@/lib/db";

interface NotesDrawerProps {
  symbol: string;
  open: boolean;
  onClose: () => void;
  onNoteUpdated: (hasNote: boolean) => void;
}

export function NotesDrawer({ symbol, open, onClose, onNoteUpdated }: NotesDrawerProps) {
  const [content, setContent] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    localDb.getNote(symbol).then((text) => {
      if (!cancelled) setContent(text);
    });
    return () => {
      cancelled = true;
    };
  }, [symbol, open]);

  if (!open) return null;

  const handleSave = async () => {
    await localDb.saveNote(symbol, content);
    onNoteUpdated(content.trim().length > 0);
    setSaved(true);
    setTimeout(() => setSaved(false), 1400);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Research Notes for ${symbol}`}
        data-testid="notes-drawer"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:w-[380px] h-full bg-[#12161F] border-l border-white/[0.08] flex flex-col shadow-2xl"
      >
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <StickyNote className="w-4 h-4 text-[#3B82F6]" />
            <h2 className="text-sm font-semibold text-white">
              Notes · <span className="font-mono-num">{symbol}</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notes"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 p-5 flex flex-col gap-3">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={`Write thesis, key levels, or catalyst notes for ${symbol}... Stored locally in ./data/forecaster.db.`}
            data-testid="notes-textarea"
            className="flex-1 w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] p-3.5 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-[#3B82F6] resize-none leading-relaxed"
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#10B981] flex items-center gap-1">
              {saved && (
                <>
                  <Check className="w-3.5 h-3.5" /> Saved to SQLite
                </>
              )}
            </span>
            <button
              type="button"
              onClick={handleSave}
              data-testid="save-note-btn"
              className="rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] px-4 py-2 text-xs font-medium text-white transition cursor-pointer"
            >
              Save Note
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
