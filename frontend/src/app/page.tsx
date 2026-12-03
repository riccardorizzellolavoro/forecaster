"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnnouncementBars } from "@/components/landing/AnnouncementBars";
import { Navbar } from "@/components/landing/Navbar";
import { HeroSection } from "@/components/landing/HeroSection";
import { ProductShowcase } from "@/components/landing/ProductShowcase";
import { PricingSection } from "@/components/landing/PricingSection";
import { FunnelModals, type FunnelModalType } from "@/components/landing/FunnelModals";
import { SupportChatWidget } from "@/components/landing/SupportChatWidget";
import { ForecasterLogo } from "@/components/ForecasterLogo";

export default function LandingPage() {
  const [activeModal, setActiveModal] = useState<FunnelModalType>(null);

  return (
    <div className="min-h-screen flex flex-col bg-[#07090E] text-slate-100">
      {/* 1. Stacked Dismissible Announcement Bars (Hot Pink #F45B9C & Mint Green #B9F6CA) */}
      <AnnouncementBars
        onOpenVideoModal={() => setActiveModal("crash_video")}
        onOpenWebinarModal={() => setActiveModal("weekly_webinar")}
      />

      {/* 2. Sticky White Navigation Bar */}
      <Navbar />

      {/* 3. Deep Space Hero Section (#07090E) with Astronaut Visual & Keynote CTA */}
      <main className="flex-1">
        <HeroSection onOpenKeynoteModal={() => setActiveModal("keynote_live")} />

        {/* 4. Below-the-Fold Interactive Product Showcase */}
        <ProductShowcase />

        {/* 5. Transparent Pricing & 7-Day No-CC Trial */}
        <PricingSection />
      </main>

      {/* Footer */}
      <footer className="bg-[#07090E] border-t border-slate-800/80 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <ForecasterLogo dark compact />
            <p className="mt-2.5 text-xs text-slate-500 max-w-md">
              Quantitative research platform for deterministic valuation, detrended seasonality,
              CFTC COT positioning, and grounded filing intelligence. Not investment advice.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-semibold text-slate-400">
            <Link href="/terminal" className="hover:text-white transition">
              Terminal Overview
            </Link>
            <Link href="/terminal/valuation/AAPL" className="hover:text-white transition">
              Fair Value Engine
            </Link>
            <Link href="/terminal/seasonality/AAPL" className="hover:text-white transition">
              30Y Seasonality
            </Link>
            <Link href="/terminal/smart-money" className="hover:text-white transition">
              COT &amp; Insiders
            </Link>
            <Link href="/terminal/screener" className="hover:text-white transition">
              Multi-Asset Screener
            </Link>
          </div>
        </div>
      </footer>

      {/* Event / Video / Webinar Lead Capture Modals */}
      <FunnelModals activeModal={activeModal} onClose={() => setActiveModal(null)} />

      {/* Floating Bottom-Right Live Support Chat */}
      <SupportChatWidget />
    </div>
  );
}
