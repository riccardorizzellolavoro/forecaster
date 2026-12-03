"use client";

import React from "react";

interface HeroSectionProps {
  onOpenKeynoteModal: () => void;
}

export function HeroSection({ onOpenKeynoteModal }: HeroSectionProps) {
  return (
    <section
      aria-label="Forecaster Keynote Hero"
      className="relative w-full bg-[#0B0E14] text-white overflow-hidden min-h-[580px] lg:min-h-[640px] flex items-center"
    >
      {/* Full-bleed Astronaut Visual seamlessly fading into #0B0E14 */}
      <div className="absolute inset-0 pointer-events-none select-none">
        <img
          src="/images/hero-astronaut.jpg"
          alt="Astronaut looking upward with Earth and orbital visor reflection"
          className="w-full h-full object-cover object-[20%_center] lg:object-left opacity-90"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(11,14,20,0.08) 0%, rgba(11,14,20,0.35) 38%, rgba(11,14,20,0.92) 60%, #0B0E14 82%)",
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(11,14,20,0.35) 0%, rgba(11,14,20,0) 20%, rgba(11,14,20,0) 78%, #0B0E14 100%)",
          }}
        />
      </div>

      {/* Focused Right-Aligned Keynote Content */}
      <div className="relative z-10 max-w-6xl w-full mx-auto px-6 py-20 lg:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
          <div className="hidden lg:block lg:col-span-5" />

          <div className="lg:col-span-7 flex flex-col items-start lg:items-end lg:text-right">
            <h1 className="text-5xl sm:text-6xl lg:text-[72px] font-bold tracking-[-0.03em] leading-[1.03] text-white">
              A NEW WORLD
            </h1>

            <p className="mt-5 text-xl sm:text-2xl font-medium text-slate-200 tracking-tight">
              Forecaster Keynote LIVE EVENT
            </p>

            <p className="mt-2 text-sm sm:text-base text-slate-400">
              Wednesday, December 16, 2026 · 11:00 CET (UTC+1)
            </p>

            <p className="mt-6 max-w-md text-sm sm:text-[15px] text-slate-400 leading-relaxed">
              Deterministic stock valuation, 30-year detrended seasonality, and citation-locked AI
              filing analysis—unified in one calm terminal.
            </p>

            <div className="mt-9">
              <button
                type="button"
                onClick={onOpenKeynoteModal}
                data-testid="hero-register-event-btn"
                className="inline-flex items-center justify-center rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] px-7 py-3.5 text-sm font-semibold text-white transition-colors cursor-pointer"
              >
                Register for the Keynote
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
