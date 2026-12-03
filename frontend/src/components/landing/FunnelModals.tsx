"use client";

import React, { useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Download,
  Play,
  ShieldCheck,
  Sparkles,
  Video,
  X,
} from "lucide-react";
import { api } from "@/lib/api";

export type FunnelModalType = "crash_video" | "weekly_webinar" | "keynote_live" | null;

interface FunnelModalsProps {
  activeModal: FunnelModalType;
  onClose: () => void;
}

export function FunnelModals({ activeModal, onClose }: FunnelModalsProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [experience, setExperience] = useState("Active Swing Trader");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    message: string;
    icsUrl?: string | null;
  } | null>(null);

  if (!activeModal) return null;

  const resetAndClose = () => {
    setError(null);
    setConfirmed(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.registerFunnel({
        funnel_type: activeModal,
        email,
        full_name: fullName,
        experience_level: experience,
      });
      setConfirmed({
        message: res.message,
        icsUrl: res.ics_download_url,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const config = {
    crash_video: {
      badge: "URGENT MARKET BRIEFING",
      badgeClass: "bg-[#F45B9C]/15 text-[#F45B9C] border-[#F45B9C]/30",
      title: "STOCK MARKETS ARE CRASHING: Why I See It as an Opportunity",
      subtitle:
        "Enter your email to unlock the 18-minute institutional breakdown covering COT capitulation zones, Piotroski >= 8 bargains, and seasonal rebound windows.",
      cta: "Unlock & Play Video Now",
      ctaClass: "bg-[#F45B9C] hover:bg-[#E14587] text-white",
    },
    weekly_webinar: {
      badge: "FREE LIVE WEBINAR • DEC 2, 2026",
      badgeClass: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
      title: "Best Investments & Trading Ideas for the Week",
      subtitle:
        "Reserve your free seat for December 2, 2026. Our quant desk walks through live 30-year seasonality setups, Form 4 cluster buys, and Fair Value disconnects.",
      cta: "Reserve My Free Webinar Seat",
      ctaClass: "bg-emerald-500 hover:bg-emerald-400 text-slate-950",
    },
    keynote_live: {
      badge: "FORECASTER KEYNOTE LIVE EVENT",
      badgeClass: "bg-[#5C9CE6]/15 text-[#7CB5F5] border-[#5C9CE6]/30",
      title: "A NEW WORLD — Live Keynote Registration",
      subtitle:
        "Wednesday, December 16, 2026 at 11:00 CET (UTC+1). Register to receive your private stream link and instant .ics calendar invite.",
      cta: "Register for the Event",
      ctaClass: "bg-[#5C9CE6] hover:bg-[#498AD8] text-white",
    },
  }[activeModal];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={config.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={resetAndClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-[#0D1320] border border-slate-700/80 shadow-2xl overflow-hidden text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 border-b border-slate-800">
          <div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wider uppercase ${config.badgeClass}`}
            >
              <Sparkles className="w-3 h-3" />
              {config.badge}
            </span>
            <h2 className="mt-2.5 text-xl font-extrabold tracking-tight text-white leading-snug">
              {config.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6">
          {activeModal === "crash_video" && (
            <div className="mb-5 relative rounded-xl overflow-hidden bg-gradient-to-br from-[#141C2E] via-[#0B101C] to-[#1E1024] border border-slate-700/80 aspect-video flex flex-col items-center justify-center p-5 text-center">
              {confirmed ? (
                <div className="space-y-3 w-full">
                  <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-3 py-1 text-xs font-semibold text-emerald-300">
                    <Video className="w-3.5 h-3.5" />
                    NOW PLAYING • 18:42 HD STRATEGY BRIEFING
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-left bg-black/40 p-3 rounded-lg border border-slate-700/60">
                    <div>
                      <div className="text-[10px] text-slate-400">Chapter 1</div>
                      <div className="text-xs font-semibold text-white">COT Capitulation</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Chapter 2</div>
                      <div className="text-xs font-semibold text-white">DCF Margin of Safety</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Chapter 3</div>
                      <div className="text-xs font-semibold text-white">Dec–Jan Seasonality</div>
                    </div>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full w-1/3 bg-[#F45B9C] rounded-full animate-pulse" />
                  </div>
                </div>
              ) : (
                <>
                  <div className="w-14 h-14 rounded-full bg-[#F45B9C] text-white flex items-center justify-center shadow-lg shadow-pink-500/30 mb-3">
                    <Play className="w-6 h-6 fill-current ml-0.5" />
                  </div>
                  <p className="text-sm font-bold text-white">
                    Private Strategy Briefing (18:42)
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Unlock instant playback with your email below
                  </p>
                </>
              )}
            </div>
          )}

          {confirmed ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-emerald-300">Registration Confirmed</p>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    {confirmed.message}
                  </p>
                </div>
              </div>

              {activeModal === "keynote_live" && (
                <a
                  href={confirmed.icsUrl || "/api/ics"}
                  download="forecaster-keynote-2026.ics"
                  data-testid="download-ics-btn"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#5C9CE6] hover:bg-[#498AD8] px-4 py-3 text-sm font-bold text-white transition"
                >
                  <Download className="w-4 h-4" />
                  Download Calendar Invite (.ics) — Dec 16, 11:00 CET
                </a>
              )}

              <button
                type="button"
                onClick={resetAndClose}
                className="w-full rounded-xl border border-slate-700 hover:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-200 transition cursor-pointer"
              >
                Return to Forecaster.biz
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <p className="text-sm text-slate-300 leading-relaxed">{config.subtitle}</p>

              {activeModal === "keynote_live" && (
                <div className="flex items-center gap-2.5 rounded-lg bg-slate-900/90 border border-slate-800 px-3.5 py-2.5 text-xs text-slate-300">
                  <Calendar className="w-4 h-4 text-[#5C9CE6] shrink-0" />
                  <span>
                    <strong className="text-white">Wednesday, December 16, 2026</strong> • 11:00 CET (UTC+1)
                  </span>
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#5C9CE6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Work or Personal Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@deskcapital.com"
                    className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#5C9CE6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Primary Focus
                  </label>
                  <select
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                    className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#5C9CE6]"
                  >
                    <option value="Active Swing Trader">Active Swing Trader (Seasonality & COT)</option>
                    <option value="Fundamental Equity Investor">Fundamental Investor (DCF / EVA / Quality)</option>
                    <option value="Portfolio Manager / Quant">Portfolio Manager / Institutional Quant</option>
                  </select>
                </div>
              </div>

              {error && (
                <p className="text-xs font-medium text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className={`w-full rounded-xl px-4 py-3 text-sm font-bold shadow-lg transition cursor-pointer disabled:opacity-60 ${config.ctaClass}`}
              >
                {submitting ? "Confirming registration..." : config.cta}
              </button>

              <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                100% free access • No credit card required • Unsubscribe anytime
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
