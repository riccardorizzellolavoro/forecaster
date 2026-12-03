"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { ForecasterLogo } from "@/components/ForecasterLogo";

export default function SignInPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"trial" | "signin">("trial");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          name: name || email.split("@")[0],
          tier: mode === "trial" ? "7-Day Free Trial (No CC)" : "Pro Quant Member",
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.detail || "Authentication failed");
      }
      router.push("/terminal");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07090E] text-slate-100 flex flex-col justify-between">
      <div className="max-w-7xl w-full mx-auto px-6 py-6 flex items-center justify-between">
        <Link href="/">
          <ForecasterLogo dark />
        </Link>
        <Link
          href="/terminal"
          className="text-xs font-semibold text-slate-400 hover:text-white transition"
        >
          Continue to Terminal Demo →
        </Link>
      </div>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-2xl bg-[#0E1525] border border-slate-800 shadow-2xl p-8">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#5C9CE6]/15 border border-[#5C9CE6]/30 px-3 py-1 text-[11px] font-bold text-[#7CB5F5] mb-4">
            <Sparkles className="w-3.5 h-3.5" />
            7-DAY FREE TRIAL • NO CREDIT CARD REQUIRED
          </div>

          <h1 className="text-2xl font-extrabold tracking-tight text-white">
            {mode === "trial" ? "Start your Forecaster Terminal trial" : "Sign in to Forecaster.biz"}
          </h1>
          <p className="text-sm text-slate-400 mt-1.5">
            Instant access to multi-model DCF/EVA/Lynch valuation, 30Y detrended seasonality, COT Smart Money, and citation-locked AI transcripts.
          </p>

          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-900/90 border border-slate-800 mt-6">
            <button
              type="button"
              onClick={() => setMode("trial")}
              className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                mode === "trial"
                  ? "bg-[#5C9CE6] text-white shadow"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              7-Day Free Trial
            </button>
            <button
              type="button"
              onClick={() => setMode("signin")}
              className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                mode === "signin"
                  ? "bg-[#5C9CE6] text-white shadow"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Existing Member
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === "trial" && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jordan Vance"
                  className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#5C9CE6]"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="trader@forecaster.biz"
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#5C9CE6]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#5C9CE6]"
              />
            </div>

            {error && (
              <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#5C9CE6] hover:bg-[#498AD8] py-3 text-sm font-bold text-white shadow-lg shadow-blue-500/20 transition cursor-pointer"
            >
              {loading
                ? "Opening workspace..."
                : mode === "trial"
                ? "Activate 7-Day Free Trial"
                : "Sign In to Terminal"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-800/80 space-y-2 text-[11px] text-slate-400">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Auth.js / Clerk &amp; Stripe Subscription adapters pre-configured</span>
            </div>
            <div className="flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-[#5C9CE6]" />
              <span>Zero credit card required during your 7-day evaluation</span>
            </div>
          </div>
        </div>
      </main>

      <footer className="py-5 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
        <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
        Forecaster.biz Financial Intelligence Terminal • Institutional Quantitative Suite
      </footer>
    </div>
  );
}
