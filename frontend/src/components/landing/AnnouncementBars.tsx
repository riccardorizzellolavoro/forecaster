"use client";

import React, { useState } from "react";
import { X, ChevronRight, Sparkles } from "lucide-react";

interface AnnouncementBarsProps {
  onOpenVideoModal: () => void;
  onOpenWebinarModal: () => void;
}

export function AnnouncementBars({
  onOpenVideoModal,
  onOpenWebinarModal,
}: AnnouncementBarsProps) {
  const [showBar1, setShowBar1] = useState(true);
  const [showBar2, setShowBar2] = useState(true);

  if (!showBar1 && !showBar2) return null;

  return (
    <div className="w-full relative z-50">
      {/* Bar 1: Hot Pink #F45B9C */}
      {showBar1 && (
        <div
          role="region"
          aria-label="Market Crash Video Announcement"
          className="w-full bg-[#F45B9C] text-white px-4 py-2.5 text-center relative"
        >
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 pr-7">
            <span className="text-xs sm:text-[13px] font-semibold tracking-tight leading-snug">
              STOCK MARKETS ARE CRASHING: why I see it as an opportunity (and what I&apos;m doing)
            </span>
            <button
              type="button"
              onClick={onOpenVideoModal}
              data-testid="bar1-watch-video-btn"
              className="inline-flex items-center gap-1 rounded-full bg-white text-[#C2185B] hover:bg-pink-50 px-3.5 py-1 text-xs font-bold shadow-sm transition cursor-pointer"
            >
              Watch the video! &gt;
            </button>
          </div>
          <button
            type="button"
            aria-label="Dismiss crash video announcement"
            onClick={() => setShowBar1(false)}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-white/85 hover:text-white hover:bg-black/10 transition cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Bar 2: Mint Green #B9F6CA */}
      {showBar2 && (
        <div
          role="region"
          aria-label="Weekly Webinar Announcement"
          className="w-full bg-[#B9F6CA] text-[#0B1F16] px-4 py-2 text-center relative border-b border-emerald-300/60"
        >
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 pr-7">
            <span className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-semibold tracking-tight leading-snug">
              <Sparkles className="w-3.5 h-3.5 text-emerald-700 shrink-0 hidden sm:inline" />
              Best investments/trading ideas for the week — Join our free webinar on December 2, 2026
            </span>
            <button
              type="button"
              onClick={onOpenWebinarModal}
              data-testid="bar2-webinar-signup-btn"
              className="inline-flex items-center gap-1 rounded-full bg-white text-[#0B1F16] hover:bg-emerald-50 border border-emerald-900/10 px-3.5 py-1 text-xs font-bold shadow-sm transition cursor-pointer"
            >
              Sign Up
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>
          <button
            type="button"
            aria-label="Dismiss weekly webinar announcement"
            onClick={() => setShowBar2(false)}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#0B1F16]/70 hover:text-[#0B1F16] hover:bg-black/5 transition cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
