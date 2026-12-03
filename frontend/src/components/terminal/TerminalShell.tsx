"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bot,
  Calculator,
  CalendarRange,
  Filter,
  LayoutDashboard,
  Menu,
  Radar,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { ForecasterLogo } from "@/components/ForecasterLogo";
import { AiAnalystDrawer } from "@/components/terminal/AiAnalystDrawer";
import { TickerSearchModal } from "@/components/terminal/TickerSearchModal";
import { api } from "@/lib/api";
import type { InstrumentSummary, UserSession } from "@/lib/types";
import { formatPrice, formatSignedPct } from "@/lib/utils";

const CORE_WATCHLIST = ["AAPL", "NVDA", "MSFT", "EURUSD", "BTCUSD", "GC=F", "GOOGL", "AMZN", "AMD"];

function extractTickerFromPath(pathname: string): string | null {
  const m = pathname.match(/^\/terminal\/(?:valuation|seasonality)\/([^/]+)/i);
  if (m?.[1]) {
    return decodeURIComponent(m[1]).toUpperCase();
  }
  return null;
}

export function TerminalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const [instruments, setInstruments] = useState<InstrumentSummary[]>([]);
  const [activeTicker, setActiveTicker] = useState<string>("AAPL");
  const [searchOpen, setSearchOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [session, setSession] = useState<UserSession>({ authenticated: false });

  // Sync active ticker with route params
  useEffect(() => {
    const routeTicker = extractTickerFromPath(pathname);
    if (routeTicker) {
      setActiveTicker(routeTicker);
    }
  }, [pathname]);

  // Load universe instruments & user session
  useEffect(() => {
    api.getInstruments().then(setInstruments).catch(() => {});
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then(setSession)
      .catch(() => {});
  }, []);

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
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
    (ticker: string, target?: "overview" | "valuation" | "seasonality") => {
      const upper = ticker.toUpperCase();
      setActiveTicker(upper);
      if (target === "valuation" || pathname.startsWith("/terminal/valuation")) {
        router.push(`/terminal/valuation/${encodeURIComponent(upper)}`);
      } else if (target === "seasonality" || pathname.startsWith("/terminal/seasonality")) {
        router.push(`/terminal/seasonality/${encodeURIComponent(upper)}`);
      } else if (target === "overview") {
        router.push(`/terminal?ticker=${encodeURIComponent(upper)}`);
      } else {
        router.push(`/terminal/valuation/${encodeURIComponent(upper)}`);
      }
    },
    [pathname, router]
  );

  const navItems = [
    {
      label: "Terminal Overview",
      href: "/terminal",
      icon: LayoutDashboard,
      active: pathname === "/terminal",
    },
    {
      label: "Valuation & Quality",
      href: `/terminal/valuation/${encodeURIComponent(activeTicker)}`,
      icon: Calculator,
      active: pathname.startsWith("/terminal/valuation"),
    },
    {
      label: "30Y Seasonality",
      href: `/terminal/seasonality/${encodeURIComponent(activeTicker)}`,
      icon: CalendarRange,
      active: pathname.startsWith("/terminal/seasonality"),
    },
    {
      label: "COT & Smart Money",
      href: "/terminal/smart-money",
      icon: Radar,
      active: pathname.startsWith("/terminal/smart-money"),
    },
    {
      label: "Multi-Asset Screener",
      href: "/terminal/screener",
      icon: Filter,
      active: pathname.startsWith("/terminal/screener"),
    },
  ];

  const watchlistItems = useMemo(() => {
    const map = new Map(instruments.map((i) => [i.ticker, i]));
    return CORE_WATCHLIST.map((t) => map.get(t)).filter(Boolean) as InstrumentSummary[];
  }, [instruments]);

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-4 h-14 border-b border-slate-800/90 flex items-center justify-between">
        <Link href="/" className="focus:outline-none">
          <ForecasterLogo dark compact />
        </Link>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1 text-slate-400 hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="p-3 space-y-1">
        <div className="px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Quant Modules
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setMobileNavOpen(false)}
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                item.active
                  ? "bg-[#5C9CE6]/15 text-white border border-[#5C9CE6]/40 shadow-sm"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/60 border border-transparent"
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${item.active ? "text-[#5C9CE6]" : ""}`} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Quick Ticker Watchlist */}
      <div className="flex-1 overflow-y-auto terminal-scroll px-3 py-2 border-t border-slate-800/80">
        <div className="px-2.5 pb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
          <span>Active Universe</span>
          <span className="text-emerald-400">LIVE</span>
        </div>
        <div className="space-y-1">
          {watchlistItems.map((inst) => {
            const selected = inst.ticker === activeTicker;
            return (
              <button
                key={inst.ticker}
                type="button"
                onClick={() => {
                  handleSelectTicker(inst.ticker);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-left transition cursor-pointer ${
                  selected
                    ? "bg-[#152238] border border-[#5C9CE6]/40"
                    : "hover:bg-slate-800/50 border border-transparent"
                }`}
              >
                <div className="min-w-0">
                  <div className="font-mono-num text-xs font-extrabold text-white">
                    {inst.ticker}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate max-w-[96px]">
                    {inst.name}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono-num text-[11px] font-bold text-slate-200">
                    {formatPrice(inst.price, inst.asset_class)}
                  </div>
                  <div
                    className={`font-mono-num text-[10px] font-semibold ${
                      inst.change_1d_pct >= 0 ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {formatSignedPct(inst.change_1d_pct)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Trial / Keynote Status */}
      <div className="p-3 border-t border-slate-800/80 bg-[#0A0F1A]">
        <div className="rounded-xl bg-gradient-to-br from-[#132038] to-[#0D1424] border border-slate-800 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#7CB5F5]">
            <Sparkles className="w-3.5 h-3.5" />
            {session.authenticated ? session.tier : "7-Day Trial Active"}
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            {session.authenticated
              ? `Signed in as ${session.email}`
              : "Seed + EODHD / FMP / SEC / CFTC adapters ready."}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#07090E] text-slate-100 flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:block w-[236px] shrink-0 bg-[#0B111E] border-r border-slate-800/90 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/75 backdrop-blur-sm flex"
          onClick={() => setMobileNavOpen(false)}
        >
          <div
            className="w-[260px] bg-[#0B111E] h-full border-r border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Column: Top Bar + Workspace + Persistent Right AI Drawer */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Command Header */}
        <header className="h-14 sticky top-0 z-30 bg-[#0B111E]/95 backdrop-blur border-b border-slate-800/90 px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation sidebar"
              className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Cmd+K Search Trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              data-testid="cmdk-trigger"
              className="flex items-center justify-between gap-3 w-[220px] sm:w-[320px] rounded-xl bg-[#070B14] hover:bg-[#0D1424] border border-slate-700/80 hover:border-[#5C9CE6]/60 px-3 py-1.5 text-xs text-slate-400 transition cursor-pointer"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 text-[#5C9CE6] shrink-0" />
                <span className="truncate">Search ticker (AAPL, NVDA, GC=F...)</span>
              </span>
              <kbd className="font-mono-num text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700 px-1.5 py-0.5 rounded shrink-0">
                ⌘K
              </kbd>
            </button>

            {/* Active Instrument Live Ticker Pill */}
            {activeInst && (
              <div className="hidden md:flex items-center gap-2.5 rounded-xl bg-[#0F172A] border border-slate-800 px-3 py-1.5">
                <span className="font-mono-num text-xs font-extrabold text-white">
                  {activeInst.ticker}
                </span>
                <span className="font-mono-num text-xs font-bold text-slate-200">
                  {formatPrice(activeInst.price, activeInst.asset_class)}
                </span>
                <span
                  className={`font-mono-num text-[11px] font-bold ${
                    activeInst.change_1d_pct >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {formatSignedPct(activeInst.change_1d_pct)}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/"
              className="hidden sm:inline-flex items-center rounded-lg border border-slate-800 hover:border-slate-600 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white transition"
            >
              Keynote Funnel
            </Link>
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              data-testid="toggle-ai-drawer-btn"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                drawerOpen
                  ? "bg-[#5C9CE6] text-white shadow shadow-[#5C9CE6]/25"
                  : "bg-[#131C2F] text-slate-200 border border-slate-700 hover:border-[#5C9CE6]"
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>AI Analyst</span>
            </button>
          </div>
        </header>

        {/* Body + Persistent Right Drawer */}
        <div className="flex-1 flex min-w-0">
          <main className="flex-1 min-w-0 p-4 sm:p-6 overflow-x-hidden">
            {children}
          </main>
          <AiAnalystDrawer
            ticker={activeTicker}
            open={drawerOpen}
            onClose={() => setDrawerOpen(false)}
          />
        </div>
      </div>

      <TickerSearchModal
        open={searchOpen}
        instruments={instruments}
        activeTicker={activeTicker}
        onClose={() => setSearchOpen(false)}
        onSelectTicker={handleSelectTicker}
      />
    </div>
  );
}
