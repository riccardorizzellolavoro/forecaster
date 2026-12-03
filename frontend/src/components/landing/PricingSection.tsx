"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ShieldCheck, Sparkles } from "lucide-react";

export function PricingSection() {
  const router = useRouter();
  const [billing, setBilling] = useState<"monthly" | "annual">("annual");
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleCheckout = async (plan: "trial" | "pro" | "institutional") => {
    setBusyPlan(plan);
    setNotice(null);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, billing }),
      });
      const data = await res.json();
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      setNotice(data.message || "Trial activated! Redirecting to Forecaster Terminal...");
      setTimeout(() => router.push(data.redirectUrl || "/terminal"), 700);
    } catch {
      router.push("/terminal");
    } finally {
      setBusyPlan(null);
    }
  };

  const tiers = [
    {
      id: "trial" as const,
      name: "7-Day Free Trial",
      badge: "NO CREDIT CARD",
      price: "$0",
      period: "for 7 full days",
      description: "Test the complete Forecaster Terminal across equities, FX, commodities, and crypto.",
      features: [
        "All 6 Valuation & Quality models (DCF, EVA, Lynch, Piotroski, Altman, Beneish)",
        "10Y / 20Y / 30Y detrended seasonality & drag-select backtester",
        "CFTC COT dashboard & SEC Form 4 / Congress feed",
        "Citation-locked AI Transcript Analyst (25 queries/day)",
      ],
      cta: "Start 7-Day Free Trial",
      featured: false,
    },
    {
      id: "pro" as const,
      name: "Pro Quant",
      badge: "MOST POPULAR",
      price: billing === "annual" ? "$37" : "$49",
      period: billing === "annual" ? "/mo billed annually" : "/month",
      description: "For active swing traders and fundamental investors running daily quant screens.",
      features: [
        "Unlimited tickers + live EODHD / FMP / SEC EDGAR sync",
        "Multi-Asset Screener with custom saved alert presets",
        "Real-time COT extreme-percentile & Form 4 cluster alerts",
        "Unlimited Citation-Locked AI Analyst transcript audits",
        "Includes 7-day free trial before first charge",
      ],
      cta: "Start Pro 7-Day Trial",
      featured: true,
    },
    {
      id: "institutional" as const,
      name: "Institutional Desk",
      badge: "TEAM & API",
      price: billing === "annual" ? "$112" : "$149",
      period: billing === "annual" ? "/mo billed annually" : "/month",
      description: "Built for family offices, RIAs, and quantitative research desks.",
      features: [
        "Everything in Pro Quant plus 5 desk seats",
        "REST API access to Valuation, Seasonality & COT endpoints",
        "Exportable PDF research briefs & CSV seasonal backtests",
        "Priority onboarding & dedicated quant support",
      ],
      cta: "Launch Desk Trial",
      featured: false,
    },
  ];

  return (
    <section
      id="pricing"
      className="w-full bg-[#0A0F1A] border-t border-slate-800/80 py-20 px-4 sm:px-6 lg:px-8"
    >
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-xs font-bold text-emerald-400 uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            Transparent Pricing
          </span>
          <h2 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Start with a 7-day free trial. No credit card required.
          </h2>
          <p className="mt-3 text-slate-400">
            Upgrade anytime via Stripe with instant cancellation and zero hidden data fees.
          </p>

          {/* Monthly / Annual Billing Toggle */}
          <div className="mt-7 inline-flex items-center rounded-xl bg-[#11192B] border border-slate-800 p-1">
            <button
              type="button"
              onClick={() => setBilling("monthly")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                billing === "monthly" ? "bg-[#5C9CE6] text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBilling("annual")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                billing === "annual" ? "bg-[#5C9CE6] text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Annual
              <span className="rounded bg-emerald-400/20 text-emerald-300 px-1.5 py-0.5 text-[10px]">
                Save 25%
              </span>
            </button>
          </div>
        </div>

        {notice && (
          <div className="mt-6 max-w-xl mx-auto rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-4 py-3 text-center text-sm font-semibold text-emerald-300">
            {notice}
          </div>
        )}

        <div className="mt-12 grid grid-cols-1 lg:grid-cols-3 gap-6">
          {tiers.map((tier) => (
            <div
              key={tier.id}
              className={`rounded-2xl p-7 flex flex-col justify-between transition ${
                tier.featured
                  ? "bg-gradient-to-b from-[#132038] to-[#0E1627] border-2 border-[#5C9CE6] shadow-2xl shadow-[#5C9CE6]/15"
                  : "bg-[#0F1624] border border-slate-800"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-extrabold text-white">{tier.name}</h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider ${
                      tier.featured
                        ? "bg-[#5C9CE6] text-white"
                        : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {tier.badge}
                  </span>
                </div>
                <div className="mt-5 flex items-baseline gap-1.5">
                  <span className="font-mono-num text-4xl font-black text-white">{tier.price}</span>
                  <span className="text-xs font-medium text-slate-400">{tier.period}</span>
                </div>
                <p className="mt-3 text-xs text-slate-400 leading-relaxed">{tier.description}</p>

                <ul className="mt-6 space-y-3 text-sm text-slate-200">
                  {tier.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span className="text-[13px] leading-snug">{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={busyPlan === tier.id}
                onClick={() => handleCheckout(tier.id)}
                className={`mt-8 w-full rounded-xl py-3 px-4 text-sm font-bold transition cursor-pointer ${
                  tier.featured
                    ? "bg-[#5C9CE6] hover:bg-[#498AD8] text-white shadow-lg shadow-[#5C9CE6]/25"
                    : "bg-slate-800 hover:bg-slate-700 text-white border border-slate-700"
                }`}
              >
                {busyPlan === tier.id ? "Initializing..." : tier.cta}
              </button>
            </div>
          ))}
        </div>

        <p className="mt-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          Secured by Stripe Billing • 7-Day No-Credit-Card Trial • Instant Terminal Activation
        </p>
      </div>
    </section>
  );
}
