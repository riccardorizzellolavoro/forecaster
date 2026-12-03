"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Calendar, Radio, Sparkles } from "lucide-react";

interface HeroSectionProps {
  onOpenKeynoteModal: () => void;
}

export function HeroSection({ onOpenKeynoteModal }: HeroSectionProps) {
  return (
    <section
      aria-label="Forecaster Keynote Hero"
      className="relative w-full bg-[#07090E] text-white overflow-hidden min-h-[600px] lg:min-h-[680px] flex items-center"
    >
      {/* Full-bleed Astronaut Visual anchored left, seamlessly blending into #07090E */}
      <div className="absolute inset-0 pointer-events-none select-none">
        <img
          src="/images/hero-astronaut.jpg"
          alt="Astronaut looking upward with glowing Earth and orbital wireframe visor reflection"
          className="w-full h-full object-cover object-[22%_center] lg:object-left opacity-95"
        />
        {/* Seamless dark-space gradient ensuring crisp readability on right half and mobile */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(7,9,14,0.08) 0%, rgba(7,9,14,0.32) 38%, rgba(7,9,14,0.88) 58%, rgba(7,9,14,0.98) 76%, #07090E 100%)",
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(7,9,14,0.45) 0%, rgba(7,9,14,0) 22%, rgba(7,9,14,0) 78%, #07090E 100%)",
          }}
        />
      </div>

      {/* Subtle cosmic radial accent glow behind right copy */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full bg-[#5C9CE6]/10 blur-[120px]"
      />

      {/* Right-aligned Editorial Content Grid */}
      <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-8">
          {/* Left visual breathing room for astronaut */}
          <div className="hidden lg:block lg:col-span-5" />

          {/* Right-aligned Hero Headline & Event CTA */}
          <div className="lg:col-span-7 flex flex-col items-start lg:items-end lg:text-right">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#5C9CE6]/40 bg-[#5C9CE6]/10 px-3.5 py-1.5 text-xs font-bold tracking-widest uppercase text-[#8BC0F7] mb-6 backdrop-blur-sm">
              <Radio className="w-3.5 h-3.5 text-[#5C9CE6] animate-pulse" />
              Global Institutional Unveiling
            </div>

            <h1 className="text-5xl sm:text-6xl lg:text-[76px] font-black tracking-[-0.03em] leading-[1.02] text-white drop-shadow-[0_6px_30px_rgba(0,0,0,0.65)]">
              A NEW WORLD
            </h1>

            <p className="mt-5 text-xl sm:text-2xl lg:text-[28px] font-bold tracking-tight text-[#A5CCF6]">
              Forecaster Keynote LIVE EVENT
            </p>

            <div className="mt-3 inline-flex items-center gap-2.5 text-sm sm:text-base font-medium text-slate-300 bg-white/[0.04] border border-white/10 rounded-xl px-4 py-2 backdrop-blur-sm">
              <Calendar className="w-4 h-4 text-[#5C9CE6] shrink-0" />
              <span>Wednesday, December 16, 2026, 11:00 CET (UTC+1)</span>
            </div>

            <p className="mt-5 max-w-xl text-sm sm:text-[15px] text-slate-400 leading-relaxed">
              Experience the next era of quantitative market research: deterministic DCF/EVA/Lynch
              valuation, 30-year detrended seasonality, live CFTC COT &amp; insider tracking, and a
              zero-hallucination AI financial analyst strictly grounded in SEC filings.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-start lg:justify-end gap-3.5">
              <button
                type="button"
                onClick={onOpenKeynoteModal}
                data-testid="hero-register-event-btn"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#5C9CE6] hover:bg-[#498AD8] px-7 py-3.5 text-[15px] font-bold text-white shadow-xl shadow-[#5C9CE6]/25 transition transform hover:-translate-y-0.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Register for the event
              </button>

              <Link
                href="/terminal"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-white/[0.04] hover:bg-white/[0.09] hover:border-slate-500 px-6 py-3.5 text-[15px] font-semibold text-slate-100 transition"
              >
                Open Live Terminal
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Trust metrics bar */}
            <div className="mt-10 pt-6 border-t border-white/10 grid grid-cols-3 gap-6 sm:gap-10 w-full max-w-lg lg:ml-auto">
              <div>
                <div className="font-mono-num text-xl sm:text-2xl font-extrabold text-white">30Y</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Detrended Cycles</div>
              </div>
              <div>
                <div className="font-mono-num text-xl sm:text-2xl font-extrabold text-white">6 Models</div>
                <div className="text-[11px] text-slate-400 mt-0.5">DCF, EVA &amp; Quality</div>
              </div>
              <div>
                <div className="font-mono-num text-xl sm:text-2xl font-extrabold text-emerald-400">100%</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Citation-Locked AI</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
