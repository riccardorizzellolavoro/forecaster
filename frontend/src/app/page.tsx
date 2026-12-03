"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnnouncementBars } from "@/components/landing/AnnouncementBars";
import { Navbar } from "@/components/landing/Navbar";
import { HeroSection } from "@/components/landing/HeroSection";
import { ProductShowcase } from "@/components/landing/ProductShowcase";
import { PricingSection } from "@/components/landing/PricingSection";
import { FunnelModals, type FunnelModalType } from "@/components/landing/FunnelModals";
import { ForecasterLogo } from "@/components/ForecasterLogo";

export default function LandingPage() {
  const [activeModal, setActiveModal] = useState<FunnelModalType>(null);

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0E14] text-slate-100">
      {/* Single Slim Dismissible Dark-Slate Webinar Banner */}
      <AnnouncementBars onOpenWebinarModal={() => setActiveModal("weekly_webinar")} />

      {/* Minimal 3-Link Sticky Navbar */}
      <Navbar />

      <main className="flex-1">
        {/* Focused "A NEW WORLD" Hero with Single Keynote CTA */}
        <HeroSection onOpenKeynoteModal={() => setActiveModal("keynote_live")} />

        {/* 3 Clean Interactive Feature Cards + Minimal Guides */}
        <ProductShowcase />

        {/* Calm Transparent Pricing */}
        <PricingSection />
      </main>

      <footer className="bg-[#0B0E14] border-t border-white/[0.08] py-12 px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <ForecasterLogo dark compact />
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-400">
            <Link href="/terminal/AAPL" className="hover:text-white transition-colors">
              Ticker Research
            </Link>
            <Link href="/terminal/screener" className="hover:text-white transition-colors">
              Screener
            </Link>
            <Link href="/terminal/watchlist" className="hover:text-white transition-colors">
              Watchlist
            </Link>
            <Link href="/auth/signin" className="hover:text-white transition-colors">
              Sign In
            </Link>
          </div>
        </div>
      </footer>

      <FunnelModals activeModal={activeModal} onClose={() => setActiveModal(null)} />
    </div>
  );
}
