"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { ForecasterLogo } from "@/components/ForecasterLogo";

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { label: "Features", href: "#features" },
    { label: "Pricing", href: "#pricing" },
    { label: "Tutorials", href: "#tutorials" },
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-[#0B0E14]/90 backdrop-blur-md border-b border-white/[0.08]">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
        <Link href="/" className="shrink-0 focus:outline-none">
          <ForecasterLogo dark />
        </Link>

        {/* 3 Minimal Navigation Links */}
        <nav className="hidden md:flex items-center gap-8" aria-label="Primary navigation">
          {navItems.map((item) => (
            <a
              key={item.label}
              href={item.href}
              className="text-sm font-medium text-slate-400 hover:text-white transition-colors"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Subtle Sign In text link + 1 Primary CTA */}
        <div className="hidden sm:flex items-center gap-5 shrink-0">
          <Link
            href="/auth/signin"
            className="text-sm font-medium text-slate-400 hover:text-white transition-colors"
          >
            Sign In
          </Link>
          <Link
            href="/terminal/AAPL"
            data-testid="nav-trial-cta"
            className="inline-flex items-center justify-center rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] px-4 py-2 text-sm font-medium text-white transition-colors"
          >
            Start 7-Day Free Trial
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle menu"
          className="md:hidden p-2 rounded-lg text-slate-400 hover:text-white"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden bg-[#12161F] border-t border-white/[0.08] px-6 py-4 space-y-3">
          {navItems.map((item) => (
            <a
              key={item.label}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="block text-sm font-medium text-slate-300 py-1.5"
            >
              {item.label}
            </a>
          ))}
          <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-4">
            <Link href="/auth/signin" className="text-sm font-medium text-slate-300">
              Sign In
            </Link>
            <Link
              href="/terminal/AAPL"
              className="rounded-lg bg-[#3B82F6] px-4 py-2 text-sm font-medium text-white"
            >
              Start 7-Day Free Trial
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
