"use client";

import React, { useState } from "react";
import { X } from "lucide-react";

interface AnnouncementBarsProps {
  onOpenWebinarModal: () => void;
}

export function AnnouncementBars({ onOpenWebinarModal }: AnnouncementBarsProps) {
  const [visible, setVisible] = useState(true);

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Weekly Market Webinar"
      data-testid="top-webinar-banner"
      className="h-10 w-full bg-[#12161F] border-b border-white/[0.08] px-4 flex items-center justify-center relative z-50"
    >
      <button
        type="button"
        onClick={onOpenWebinarModal}
        data-testid="banner-webinar-cta"
        className="text-xs sm:text-[13px] font-medium text-slate-300 hover:text-white transition-colors truncate pr-6 cursor-pointer"
      >
        Free Weekly Market Webinar — Dec 2, 2026 ·{" "}
        <span className="text-[#3B82F6] font-semibold">Reserve a spot →</span>
      </button>

      <button
        type="button"
        aria-label="Dismiss announcement"
        onClick={() => setVisible(false)}
        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded text-slate-500 hover:text-slate-200 transition cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
