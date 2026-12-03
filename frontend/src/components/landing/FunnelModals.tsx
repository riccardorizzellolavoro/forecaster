"use client";

import React, { useState } from "react";
import { Calendar, CheckCircle2, Download, X } from "lucide-react";
import { api } from "@/lib/api";

export type FunnelModalType = "weekly_webinar" | "keynote_live" | null;

interface FunnelModalsProps {
  activeModal: FunnelModalType;
  onClose: () => void;
}

export function FunnelModals({ activeModal, onClose }: FunnelModalsProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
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
      });
      setConfirmed({ message: res.message, icsUrl: res.ics_download_url });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const isKeynote = activeModal === "keynote_live";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isKeynote ? "Keynote Registration" : "Webinar Registration"}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={resetAndClose}
    >
      <div
        className="w-full max-w-md rounded-xl bg-[#12161F] border border-white/[0.08] p-6 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#3B82F6]">
              {isKeynote ? "Forecaster Keynote Live" : "Free Weekly Webinar"}
            </p>
            <h2 className="mt-1 text-lg font-semibold text-white">
              {isKeynote ? "Register for the Keynote" : "Reserve your webinar spot"}
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close modal"
            className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-2 text-sm text-slate-400 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
          {isKeynote
            ? "Wednesday, December 16, 2026 · 11:00 CET (UTC+1)"
            : "December 2, 2026 · Weekly Market Ideas"}
        </p>

        <div className="mt-6">
          {confirmed ? (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 text-sm text-[#10B981]">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Registration Confirmed</div>
                  <p className="text-slate-300 mt-1">{confirmed.message}</p>
                </div>
              </div>

              {isKeynote && (
                <a
                  href={confirmed.icsUrl || "/api/ics"}
                  download="forecaster-keynote-2026.ics"
                  data-testid="download-ics-btn"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white transition"
                >
                  <Download className="w-4 h-4" />
                  Download Calendar Invite (.ics)
                </a>
              )}

              <button
                type="button"
                onClick={resetAndClose}
                className="w-full rounded-lg bg-white/[0.06] hover:bg-white/[0.1] px-4 py-2.5 text-sm font-medium text-slate-200 transition cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Morgan"
                  className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#3B82F6]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@deskcapital.com"
                  className="w-full rounded-lg bg-[#0B0E14] border border-white/[0.08] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#3B82F6]"
                />
              </div>

              {error && <p className="text-xs text-[#F43F5E]">{error}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] py-2.5 text-sm font-medium text-white transition cursor-pointer disabled:opacity-60"
              >
                {submitting
                  ? "Confirming..."
                  : isKeynote
                  ? "Register for the Keynote"
                  : "Reserve My Spot"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
