"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ExternalLink,
  Landmark,
  Radar,
  ShieldAlert,
  TrendingUp,
  Users,
} from "lucide-react";
import { CotPositioningChart } from "@/components/charts/CotPositioningChart";
import { api } from "@/lib/api";
import type { SmartMoneyResponse } from "@/lib/types";
import { formatCompactUsd, formatNumber, formatPrice, formatSignedPct } from "@/lib/utils";

export default function SmartMoneyPage() {
  const [contract, setContract] = useState("GC=F");
  const [viewMode, setViewMode] = useState<"net" | "percentile">("net");
  const [sourceFilter, setSourceFilter] = useState("ALL");
  const [txFilter, setTxFilter] = useState("ALL");
  const [tickerFilter, setTickerFilter] = useState("");
  const [data, setData] = useState<SmartMoneyResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .getSmartMoney({
        contract,
        source: sourceFilter,
        transaction_type: txFilter,
        ticker: tickerFilter.trim() || undefined,
      })
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [contract, sourceFilter, txFilter, tickerFilter]);

  const cot = data?.active_cot;
  const latest = cot?.points[cot.points.length - 1];

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      {/* Page Title */}
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
          Smart Money: CFTC COT &amp; Insider / Congressional Tracker
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Weekly Commitment of Traders positioning with 52-week extreme percentile alerts + SEC Form 4 cluster buys &amp; US Congress PTR disclosures
        </p>
      </div>

      {/* Extreme Percentile Alerts Banner */}
      {data && data.alerts.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {data.alerts.map((alert) => {
            const bullish = alert.signal === "Bullish Extreme";
            return (
              <button
                key={alert.contract_code}
                type="button"
                onClick={() => setContract(alert.contract_code)}
                className={`text-left rounded-2xl border p-4 transition cursor-pointer ${
                  contract === alert.contract_code
                    ? "bg-[#152238] border-[#5C9CE6]"
                    : "bg-[#0F1624] border-slate-800 hover:border-slate-600"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-xs font-extrabold text-white">
                    {alert.contract_code} • {alert.category}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      bullish
                        ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                        : "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                    }`}
                  >
                    {bullish ? (
                      <TrendingUp className="w-3 h-3" />
                    ) : (
                      <AlertTriangle className="w-3 h-3" />
                    )}
                    {alert.signal}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 mt-2 leading-snug">{alert.headline}</p>
              </button>
            );
          })}
        </div>
      )}

      {/* CFTC COT Dashboard */}
      <div className="rounded-2xl bg-[#0F1624] border border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Radar className="w-4 h-4 text-emerald-400" />
            <h2 className="text-base font-extrabold text-white mr-2">CFTC COT Positioning</h2>
            {(data?.contracts ?? []).map((c) => (
              <button
                key={c.code}
                type="button"
                onClick={() => setContract(c.code)}
                className={`font-mono-num text-xs font-bold px-3 py-1.5 rounded-lg border transition cursor-pointer ${
                  contract === c.code
                    ? "bg-[#5C9CE6] border-[#5C9CE6] text-white"
                    : "bg-[#090D16] border-slate-800 text-slate-300 hover:border-slate-600"
                }`}
              >
                {c.code} ({c.category})
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-[#090D16] border border-slate-800 rounded-lg p-1">
            <button
              type="button"
              onClick={() => setViewMode("net")}
              className={`px-3 py-1 rounded-md text-xs font-bold transition cursor-pointer ${
                viewMode === "net" ? "bg-[#5C9CE6] text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Net Contracts
            </button>
            <button
              type="button"
              onClick={() => setViewMode("percentile")}
              className={`px-3 py-1 rounded-md text-xs font-bold transition cursor-pointer ${
                viewMode === "percentile"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              52W Percentile Index
            </button>
          </div>
        </div>

        {/* COT Group Summary KPIs */}
        {cot && latest && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-[#090D16] border border-slate-800 p-4">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Commercial Hedgers (Smart Money)</span>
                <span className="font-mono-num font-bold text-emerald-400">
                  {cot.commercial_percentile_52w.toFixed(0)}th pct
                </span>
              </div>
              <div className="font-mono-num text-xl font-black text-white mt-1">
                {latest.commercial_net > 0 ? "+" : ""}
                {formatNumber(latest.commercial_net)}
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 rounded-full"
                  style={{ width: `${cot.commercial_percentile_52w}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl bg-[#090D16] border border-slate-800 p-4">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Large Speculators (Managed Money)</span>
                <span className="font-mono-num font-bold text-[#5C9CE6]">
                  {cot.large_spec_percentile_52w.toFixed(0)}th pct
                </span>
              </div>
              <div className="font-mono-num text-xl font-black text-white mt-1">
                {latest.large_spec_net > 0 ? "+" : ""}
                {formatNumber(latest.large_spec_net)}
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-[#5C9CE6] rounded-full"
                  style={{ width: `${cot.large_spec_percentile_52w}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl bg-[#090D16] border border-slate-800 p-4">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Small Traders (Non-Reportable)</span>
                <span className="font-mono-num font-bold text-purple-400">
                  {cot.small_trader_percentile_52w.toFixed(0)}th pct
                </span>
              </div>
              <div className="font-mono-num text-xl font-black text-white mt-1">
                {latest.small_trader_net > 0 ? "+" : ""}
                {formatNumber(latest.small_trader_net)}
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-purple-400 rounded-full"
                  style={{ width: `${cot.small_trader_percentile_52w}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {loading || !cot ? (
          <div className="h-[360px] rounded-xl bg-[#0B111E] animate-pulse flex items-center justify-center text-xs text-slate-500">
            Loading 156-week CFTC COT series...
          </div>
        ) : (
          <CotPositioningChart
            points={cot.points}
            contractName={cot.contract_name}
            viewMode={viewMode}
          />
        )}
      </div>

      {/* SEC Form 4 Insiders & US Congress Feed */}
      <div className="rounded-2xl bg-[#0F1624] border border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#5C9CE6]" />
              SEC Form 4 Cluster Buys/Sells &amp; US Congress Disclosures
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Track verified executive transactions, cluster alerts, and post-trade price performance
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              aria-label="Filter by disclosure source"
              className="rounded-lg bg-[#090D16] border border-slate-700 px-3 py-1.5 text-xs font-semibold text-white focus:outline-none focus:border-[#5C9CE6]"
            >
              <option value="ALL">All Sources</option>
              <option value="SEC_FORM_4">SEC Form 4 Insiders</option>
              <option value="US_CONGRESS">US Congress (PTR)</option>
            </select>

            <select
              value={txFilter}
              onChange={(e) => setTxFilter(e.target.value)}
              aria-label="Filter by transaction direction"
              className="rounded-lg bg-[#090D16] border border-slate-700 px-3 py-1.5 text-xs font-semibold text-white focus:outline-none focus:border-[#5C9CE6]"
            >
              <option value="ALL">Buys &amp; Sells</option>
              <option value="BUY">Buys Only</option>
              <option value="SELL">Sells Only</option>
            </select>

            <input
              type="text"
              value={tickerFilter}
              onChange={(e) => setTickerFilter(e.target.value)}
              placeholder="Filter ticker (AMD, NVDA...)"
              className="w-40 rounded-lg bg-[#090D16] border border-slate-700 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#5C9CE6]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-3">Ticker</th>
                <th className="py-2.5 px-3">Source</th>
                <th className="py-2.5 px-3">Insider / Lawmaker</th>
                <th className="py-2.5 px-3">Side</th>
                <th className="py-2.5 px-3 text-right">Trade Value</th>
                <th className="py-2.5 px-3 text-right">Trade Px</th>
                <th className="py-2.5 px-3 text-right">Post-Trade Perf</th>
                <th className="py-2.5 px-3">Trade Date</th>
                <th className="py-2.5 pl-3 text-right">Filing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {(data?.trades ?? []).map((tr) => (
                <tr key={tr.id} className="hover:bg-slate-900/50">
                  <td className="py-3 pr-3">
                    <Link
                      href={`/terminal/valuation/${tr.ticker}`}
                      className="font-mono-num font-extrabold text-[#7CB5F5] hover:underline"
                    >
                      {tr.ticker}
                    </Link>
                    {tr.is_cluster && (
                      <span className="ml-2 inline-flex items-center gap-0.5 rounded bg-amber-500/15 border border-amber-500/35 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                        <ShieldAlert className="w-2.5 h-2.5" />
                        CLUSTER ×{tr.cluster_size}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    {tr.source === "US_CONGRESS" ? (
                      <span className="inline-flex items-center gap-1 rounded bg-purple-500/15 text-purple-300 px-2 py-0.5 text-[10px] font-bold">
                        <Landmark className="w-3 h-3" /> Congress
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded bg-slate-800 text-slate-300 px-2 py-0.5 text-[10px] font-bold">
                        Form 4
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-bold text-white">{tr.person_name}</div>
                    <div className="text-[10px] text-slate-400">{tr.role_or_party}</div>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        tr.transaction_type === "BUY"
                          ? "bg-emerald-500/15 text-emerald-400"
                          : "bg-rose-500/15 text-rose-400"
                      }`}
                    >
                      {tr.transaction_type}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num font-bold text-white">
                    {formatCompactUsd(tr.value_usd)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num text-slate-300">
                    {formatPrice(tr.price_at_trade)}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono-num font-bold ${
                      tr.post_trade_return_pct >= 0 ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {formatSignedPct(tr.post_trade_return_pct)}
                  </td>
                  <td className="py-3 px-3 font-mono-num text-slate-400">{tr.trade_date}</td>
                  <td className="py-3 pl-3 text-right">
                    <a
                      href={tr.filing_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-white"
                    >
                      EDGAR
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
