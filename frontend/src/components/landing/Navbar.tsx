"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Flame, Menu, X } from "lucide-react";
import { ForecasterLogo } from "@/components/ForecasterLogo";

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { label: "What's Forecaster", href: "#whats-forecaster" },
    { label: "Pricing", href: "#pricing" },
    { label: "Tutorials", href: "#tutorials", hot: true },
    { label: "AI for Finance", href: "#ai-for-finance" },
    { label: "What's New", href: "#whats-new" },
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-[0_1px_12px_rgba(15,23,42,0.04)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[70px] flex items-center justify-between gap-4">
        {/* Left: Brand */}
        <Link href="/" className="shrink-0 focus:outline-none">
          <ForecasterLogo />
        </Link>

        {/* Center: Navigation Links */}
        <nav className="hidden lg:flex items-center gap-7" aria-label="Main navigation">
          {navItems.map((item) => (
            <a
              key={item.label}
              href={item.href}
              className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-slate-700 hover:text-[#5C9CE6] transition-colors"
            >
              <span>{item.label}</span>
              {item.hot && (
                <span
                  aria-label="Trending Tutorials"
                  className="inline-flex items-center justify-center rounded-full bg-gradient-to-tr from-[#EF4444] to-[#F97316] p-1 text-white shadow-sm"
                >
                  <Flame className="w-3 h-3 fill-current" />
                </span>
              )}
            </a>
          ))}
        </nav>

        {/* Right: Sign In + Try now for free */}
        <div className="hidden sm:flex items-center gap-3 shrink-0">
          <Link
            href="/auth/signin"
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-[13.5px] font-semibold text-slate-800 hover:bg-slate-50 hover:border-slate-400 transition"
          >
            Sign In
          </Link>
          <Link
            href="/terminal"
            className="inline-flex items-center justify-center rounded-lg bg-[#5C9CE6] hover:bg-[#498AD8] px-4 py-2 text-[13.5px] font-bold text-white shadow-sm shadow-blue-500/20 transition"
          >
            Try now for free
          </Link>
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle navigation menu"
          className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-white border-t border-slate-200 px-4 py-4 space-y-3 shadow-lg">
          <div className="flex flex-col space-y-2.5">
            {navItems.map((item) => (
              <a
                key={item.label}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 text-sm font-semibold text-slate-800 py-1.5"
              >
                <span>{item.label}</span>
                {item.hot && (
                  <span className="inline-flex items-center rounded-full bg-gradient-to-tr from-[#EF4444] to-[#F97316] p-1 text-white">
                    <Flame className="w-3 h-3 fill-current" />
                  </span>
                )}
              </a>
            ))}
          </div>
          <div className="pt-3 border-t border-slate-100 flex items-center gap-2.5">
            <Link
              href="/auth/signin"
              className="flex-1 text-center rounded-lg border border-slate-300 py-2 text-sm font-semibold text-slate-800"
            >
              Sign In
            </Link>
            <Link
              href="/terminal"
              className="flex-1 text-center rounded-lg bg-[#5C9CE6] py-2 text-sm font-bold text-white"
            >
              Try now for free
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
