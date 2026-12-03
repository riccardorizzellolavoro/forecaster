"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bookmark,
  Compass,
  Home,
  LineChart,
  Menu,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { ForecasterLogo } from "@/components/ForecasterLogo";
import { AiAnalystDrawer } from "@/components/terminal/AiAnalystDrawer";
import { TerminalContext } from "@/components/terminal/TerminalContext";
import { TickerSearchModal } from "@/components/terminal/TickerSearchModal";
import { api } from "@/lib/api";
import type { InstrumentSummary } from "@/lib/types";
import { formatPrice, formatSignedPct } from "@/lib/utils";

const RESERVED_SEGMENTS = new Set([
  "screener",
  "watchlist",
  "smart-money",
  "valuation",
  "seasonality",
]);

function extractTickerFromPath(pathname: string): string | null {
  const parts = pathname.split("/").filter(Boolean);
  // /terminal/[ticker]
  if (parts[0] === "terminal" && parts[1]) {
    if (!RESERVED_SEGMENTS.has(parts[1].toLowerCase())) {
      return decodeURIComponent(parts[1]).toUpperCase();
    }
    if ((parts[1] === "valuation" || parts[1] === "seasonality") && parts[2]) {
      return decodeURIComponent(parts[2]).toUpperCase();
    }
  }
  return null;
}

export function TerminalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const [instruments, setInstruments] = useState<InstrumentSummary[]>([]);
  const [activeTicker, setActiveTicker] = useState<string>("AAPL");
  const [searchOpen, setSearchOpen] = useState(false);
  // Closed by default so the main workspace breathes
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    const routeTicker = extractTickerFromPath(pathname);
    if (routeTicker) {
      setActiveTicker(routeTicker);
    }
  }, [pathname]);

  useEffect(() => {
    api.getInstruments().then(setInstruments).catch(() => {});
  }, []);

  // Global shortcuts: Cmd+K (Ticker Search) and Cmd+J (AI Analyst Drawer)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setDrawerOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const activeInst = useMemo(
    () => instruments.find((i) => i.ticker === activeTicker),
    [instruments, activeTicker]
  );

  const handleSelectTicker = useCallback(
    (ticker: string) => {
      const upper = ticker.toUpperCase();
      setActiveTicker(upper);
      router.push(`/terminal/${encodeURIComponent(upper)}`);
    },
    [router]
  );

  const openAiDrawer = useCallback((initialQuestion?: string) => {
    if (initialQuestion) {
      setPendingPrompt(initialQuestion);
    }
    setDrawerOpen(true);
  }, []);

  const isDiscover = pathname.startsWith("/terminal/screener");
  const isWatchlist = pathname.startsWith("/terminal/watchlist");
  const isResearch = !isDiscover && !isWatchlist;

  // Strictly 3 top-level destinations
  const navItems = [
    {
      label: "Discover",
      href: "/terminal/screener",
      icon: Compass,
      active: isDiscover,
    },
    {
      label: "Ticker Research",
      href: `/terminal/${encodeURIComponent(activeTicker)}`,
      icon: LineChart,
      active: isResearch,
    },
    {
      label: "Watchlist",
      href: "/terminal/watchlist",
      icon: Bookmark,
      active: isWatchlist,
    },
  ];

  const contextValue = useMemo(
    () => ({
      activeTicker,
      openAiDrawer,
      openTickerSearch: () => setSearchOpen(true),
    }),
    [activeTicker, openAiDrawer]
  );

  return (
    <TerminalContext.Provider value={contextValue}>
      <div className="min-h-screen bg-[#0B0E14] text-slate-100">
        {/* Desktop 64px Icon Rail (expands smoothly on hover without reflowing content) */}
        <aside
          aria-label="Primary Terminal Navigation"
          data-testid="terminal-icon-rail"
          className="hidden lg:flex fixed left-0 top-0 bottom-0 z-40 w-16 hover:w-56 transition-all duration-200 ease-out bg-[#12161F] border-r border-white/[0.08] flex-col justify-between overflow-hidden group shadow-xl"
        >
          <div>
            {/* Logo */}
            <Link
              href="/"
              className="h-14 px-[18px] flex items-center gap-3 border-b border-white/[0.08] focus:outline-none"
            >
              <ForecasterLogo dark iconOnly />
              <span className="text-[15px] font-semibold tracking-tight text-white opacity-0 group-hover:opacity-100 transition-opacity duration-150 whitespace-nowrap">
                Forecaster<span className="text-[#3B82F6]">.biz</span>
              </span>
            </Link>

            {/* 3 Top-Level Destinations */}
            <nav className="p-2.5 mt-2 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    title={item.label}
                    className={`h-10 px-3 rounded-lg flex items-center gap-3.5 text-sm font-medium transition-colors whitespace-nowrap ${
                      item.active
                        ? "bg-white/[0.08] text-white"
                        : "text-slate-400 hover:text-white hover:bg-white/[0.04]"
                    }`}
                  >
                    <Icon
                      className={`w-[18px] h-[18px] shrink-0 ${
                        item.active ? "text-[#3B82F6]" : ""
                      }`}
                    />
                    <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Bottom Home link */}
          <div className="p-2.5 border-t border-white/[0.08]">
            <Link
              href="/"
              title="Back to Forecaster.biz"
              className="h-10 px-3 rounded-lg flex items-center gap-3.5 text-sm font-medium text-slate-400 hover:text-white hover:bg-white/[0.04] transition-colors whitespace-nowrap"
            >
              <Home className="w-[18px] h-[18px] shrink-0" />
              <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                Landing Page
              </span>
            </Link>
          </div>
        </aside>

        {/* Mobile Drawer Nav */}
        {mobileNavOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden bg-black/60 backdrop-blur-sm flex"
            onClick={() => setMobileNavOpen(false)}
          >
            <div
              className="w-60 bg-[#12161F] border-r border-white/[0.08] h-full flex flex-col justify-between p-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
                  <ForecasterLogo dark compact />
                  <button
                    type="button"
                    onClick={() => setMobileNavOpen(false)}
                    className="p-1 text-slate-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <nav className="mt-4 space-y-1">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.label}
                        href={item.href}
                        onClick={() => setMobileNavOpen(false)}
                        className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                          item.active
                            ? "bg-white/[0.08] text-white"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        {item.label}
                      </Link>
                    );
                  })}
                </nav>
              </div>
              <Link href="/" className="text-xs text-slate-400 hover:text-white px-3 py-2">
                ← Back to Landing
              </Link>
            </div>
          </div>
        )}

        {/* Main Workspace Offset by 64px Icon Rail on Desktop */}
        <div className="lg:pl-16 min-h-screen flex flex-col">
          {/* Calm Minimal Top Bar */}
          <header className="h-14 sticky top-0 z-30 bg-[#0B0E14]/90 backdrop-blur-md border-b border-white/[0.08] px-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open menu"
                className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
              >
                <Menu className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                data-testid="cmdk-trigger"
                className="flex items-center justify-between gap-3 w-[200px] sm:w-[280px] rounded-lg bg-[#12161F] hover:bg-[#171C28] border border-white/[0.08] px-3 py-1.5 text-xs text-slate-400 transition cursor-pointer"
              >
                <span className="flex items-center gap-2 truncate">
                  <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span className="truncate">Search tickers...</span>
                </span>
                <kbd className="font-mono-num text-[10px] text-slate-500">⌘K</kbd>
              </button>

              {isResearch && activeInst && (
                <div className="hidden md:flex items-center gap-2.5 text-xs">
                  <span className="font-mono-num font-semibold text-white">
                    {activeInst.ticker}
                  </span>
                  <span className="font-mono-num text-slate-300">
                    {formatPrice(activeInst.price, activeInst.asset_class)}
                  </span>
                  <span
                    className={`font-mono-num font-medium ${
                      activeInst.change_1d_pct >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                    }`}
                  >
                    {formatSignedPct(activeInst.change_1d_pct)}
                  </span>
                </div>
              )}
            </div>

            {/* Clean "Ask AI Analyst" Pill Button (Cmd+J) */}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              data-testid="ask-ai-analyst-btn"
              className="inline-flex items-center gap-2 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] px-4 py-1.5 text-xs font-medium text-white transition-colors cursor-pointer shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ask AI Analyst</span>
              <kbd className="hidden sm:inline font-mono-num text-[10px] text-blue-100/80 ml-0.5">
                ⌘J
              </kbd>
            </button>
          </header>

          {/* Spacious Single-Focus Workspace */}
          <main className="flex-1 w-full max-w-[1280px] mx-auto px-6 py-8">{children}</main>
        </div>

        {/* Slide-Over AI Analyst Drawer (Closed by Default) */}
        <AiAnalystDrawer
          ticker={activeTicker}
          open={drawerOpen}
          pendingPrompt={pendingPrompt}
          onConsumedPrompt={() => setPendingPrompt(null)}
          onClose={() => setDrawerOpen(false)}
        />

        {/* Global Cmd+K Ticker Search */}
        <TickerSearchModal
          open={searchOpen}
          instruments={instruments}
          activeTicker={activeTicker}
          onClose={() => setSearchOpen(false)}
          onSelectTicker={handleSelectTicker}
        />
      </div>
    </TerminalContext.Provider>
  );
}
