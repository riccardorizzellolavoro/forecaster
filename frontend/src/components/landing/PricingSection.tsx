"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";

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
      setNotice(data.message || "7-day free trial activated.");
      setTimeout(() => router.push("/terminal/AAPL"), 650);
    } catch {
      router.push("/terminal/AAPL");
    } finally {
      setBusyPlan(null);
    }
  };

  const tiers = [
    {
      id: "trial" as const,
      name: "Free Trial",
      price: "$0",
      subtitle: "7 days · No credit card required",
      features: [
        "DCF, EVA, Lynch & Piotroski models",
        "10Y / 20Y / 30Y detrended seasonality",
        "CFTC COT & Form 4 insider signals",
        "Citation-locked AI Analyst drawer",
      ],
      cta: "Start 7-Day Free Trial",
      primary: false,
    },
    {
      id: "pro" as const,
      name: "Pro Quant",
      price: billing === "annual" ? "$37" : "$49",
      subtitle: billing === "annual" ? "Per month, billed annually" : "Per month, cancel anytime",
      features: [
        "Unlimited tickers & screener presets",
        "Real-time COT extreme & insider alerts",
        "Unlimited AI transcript audits",
        "7-day free trial included",
      ],
      cta: "Start Pro Trial",
      primary: true,
    },
    {
      id: "institutional" as const,
      name: "Institutional Desk",
      price: billing === "annual" ? "$112" : "$149",
      subtitle: billing === "annual" ? "Per month, 5 desk seats" : "Per month, 5 desk seats",
      features: [
        "Everything in Pro Quant",
        "REST API access to quant engines",
        "Live EODHD / FMP / SEC EDGAR sync",
        "Priority quantitative support",
      ],
      cta: "Launch Desk Trial",
      primary: false,
    },
  ];

  return (
    <section
      id="pricing"
      className="w-full bg-[#0B0E14] border-t border-white/[0.08] py-24 px-6"
    >
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              Simple, transparent pricing
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-400">
              Start free for 7 days with no credit card required.
            </p>
          </div>

          <div className="inline-flex items-center rounded-lg bg-[#12161F] border border-white/[0.08] p-1 self-start">
            <button
              type="button"
              onClick={() => setBilling("monthly")}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                billing === "monthly" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBilling("annual")}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                billing === "annual" ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Annual <span className="text-[#10B981] ml-1">-25%</span>
            </button>
          </div>
        </div>

        {notice && (
          <div className="mt-6 rounded-lg bg-[#10B981]/10 border border-[#10B981]/30 px-4 py-3 text-sm text-[#10B981]">
            {notice}
          </div>
        )}

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
          {tiers.map((tier) => (
            <div
              key={tier.id}
              className={`rounded-xl bg-[#12161F] p-6 flex flex-col justify-between gap-8 ${
                tier.primary
                  ? "border border-[#3B82F6]/50"
                  : "border border-white/[0.08]"
              }`}
            >
              <div>
                <div className="text-sm font-medium text-slate-300">{tier.name}</div>
                <div className="mt-4 text-3xl font-semibold tabular-nums text-white">
                  {tier.price}
                </div>
                <p className="mt-1 text-sm text-slate-400">{tier.subtitle}</p>

                <ul className="mt-6 pt-6 border-t border-white/[0.08] space-y-3 text-sm text-slate-300">
                  {tier.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={busyPlan === tier.id}
                onClick={() => handleCheckout(tier.id)}
                className={`w-full rounded-lg py-2.5 px-4 text-sm font-medium transition-colors cursor-pointer ${
                  tier.primary
                    ? "bg-[#3B82F6] hover:bg-[#2563EB] text-white"
                    : "bg-white/[0.06] hover:bg-white/[0.11] text-white"
                }`}
              >
                {busyPlan === tier.id ? "Opening..." : tier.cta}
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
