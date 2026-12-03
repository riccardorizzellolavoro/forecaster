"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
          tier: mode === "trial" ? "7-Day Free Trial" : "Pro Quant",
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.detail || "Authentication failed");
      }
      router.push("/terminal/AAPL");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0E14] text-slate-100 flex flex-col justify-between">
      <div className="max-w-6xl w-full mx-auto px-6 py-6 flex items-center justify-between">
        <Link href="/">
          <ForecasterLogo dark />
        </Link>
        <Link
          href="/terminal/AAPL"
          className="text-xs font-medium text-slate-400 hover:text-white transition"
        >
          Open Terminal →
        </Link>
      </div>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm rounded-xl bg-[#12161F] border border-white/[0.08] p-6">
          <h1 className="text-xl font-semibold tracking-tight text-white">
            {mode === "trial" ? "Start your 7-day free trial" : "Sign in to Forecaster"}
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            No credit card required. Full terminal access.
          </p>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0B0E14] border border-white/[0.08] mt-6">
            <button
              type="button"
              onClick={() => setMode("trial")}
              className={`py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                mode === "trial" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Free Trial
            </button>
            <button
              type="button"
              onClick={() => setMode("signin")}
              className={`py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                mode === "signin" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Sign In
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === "trial" && (
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jordan Vance"
                  className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#3B82F6]"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="trader@forecaster.biz"
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3 py-2 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            {error && <p className="text-xs text-[#F43F5E]">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] py-2.5 text-sm font-medium text-white transition cursor-pointer"
            >
              {loading
                ? "Opening workspace..."
                : mode === "trial"
                ? "Start 7-Day Free Trial"
                : "Sign In"}
            </button>
          </form>
        </div>
      </main>

      <footer className="py-6 text-center text-xs text-slate-500">
        Forecaster.biz · Quantitative Research Terminal
      </footer>
    </div>
  );
}
