/**
 * Local Multi-Asset Quantitative Screener Engine.
 * Combines local Fair Value upside %, Piotroski F-Score, Altman Z-Score, upcoming 30-day
 * seasonal win rate, Form 4 / Congressional insider buying, and CFTC COT extreme signals.
 */

import { ALL_INSTRUMENTS, type MarketCategoryId } from "../markets";
import { getLocalCotSeries } from "./cot";
import { computeLocalSeasonality } from "./seasonality";
import { getTradesForSymbol } from "./smartMoney";
import { computeLocalValuation } from "./valuation";

export interface ScreenerRow {
  symbol: string;
  ticker: string;
  name: string;
  category: MarketCategoryId;
  sector: string;
  isEquity: boolean;
  price: number;
  change1dPct: number;
  fairValue: number | null;
  upsidePct: number | null;
  piotroskiScore: number | null;
  altmanZ: number | null;
  beneishM: number | null;
  seasonal30dWinRate: number;
  seasonal30dAvgReturn: number;
  insiderBuysCount: number;
  insiderBuysUsd: number;
  hasInsiderClusterBuy: boolean;
  cotSignal: "Bullish Extreme" | "Bearish Extreme" | "Neutral";
  smartMoneyLabel: string;
  smartMoneyTone: "emerald" | "rose" | "neutral";
}

export interface ScreenerFilter {
  minUpsidePct: number | null;
  minPiotroski: number | null;
  minAltmanZ: number | null;
  minSeasonalWinRate: number | null;
  onlyInsiderBuys: boolean;
  onlyInsiderCluster: boolean;
  category: "all" | MarketCategoryId;
  search: string;
}

let CACHED_UNIVERSE: ScreenerRow[] | null = null;

export function getFullScreenerUniverse(): ScreenerRow[] {
  if (CACHED_UNIVERSE) return CACHED_UNIVERSE;

  CACHED_UNIVERSE = ALL_INSTRUMENTS.map((inst) => {
    const val = computeLocalValuation(inst.symbol);
    // Upcoming 30-day window from Dec 03 (DOY 337) -> Jan 02 (DOY 2)
    const seas = computeLocalSeasonality(inst.symbol, 337, 2, 20);
    const trades = getTradesForSymbol(inst.symbol);
    const buys = trades.filter((t) => t.transactionType === "BUY");
    const sells = trades.filter((t) => t.transactionType === "SELL");
    const hasCluster = buys.some((t) => t.isCluster);
    const buyUsd = buys.reduce((s, t) => s + t.valueUsd, 0);
    const cot = getLocalCotSeries(inst.cotCode || "ES1!");

    let smartMoneyLabel = "Neutral COT";
    let smartMoneyTone: "emerald" | "rose" | "neutral" = "neutral";
    if (hasCluster) {
      smartMoneyLabel = "Bullish Insider Cluster";
      smartMoneyTone = "emerald";
    } else if (buys.length > sells.length) {
      smartMoneyLabel = "Net Insider Buying";
      smartMoneyTone = "emerald";
    } else if (sells.length > buys.length) {
      smartMoneyLabel = "Heavy Insider Selling";
      smartMoneyTone = "rose";
    } else if (cot.signal === "Bullish Extreme") {
      smartMoneyLabel = "Bullish COT Extreme";
      smartMoneyTone = "emerald";
    } else if (cot.signal === "Bearish Extreme") {
      smartMoneyLabel = "Crowded Speculators";
      smartMoneyTone = "rose";
    }

    return {
      symbol: inst.symbol,
      ticker: inst.ticker,
      name: inst.name,
      category: inst.category,
      sector: inst.sector,
      isEquity: inst.isEquity,
      price: inst.seedPrice,
      change1dPct: inst.change1dPct,
      fairValue: val.compositeFairValue,
      upsidePct: val.mispricingPct,
      piotroskiScore: val.piotroski?.score ?? null,
      altmanZ: val.altman?.zScore ?? null,
      beneishM: val.beneish?.mScore ?? null,
      seasonal30dWinRate: seas.selected_window.win_rate_pct,
      seasonal30dAvgReturn: seas.selected_window.avg_return_pct,
      insiderBuysCount: buys.length,
      insiderBuysUsd: buyUsd,
      hasInsiderClusterBuy: hasCluster,
      cotSignal: cot.signal,
      smartMoneyLabel,
      smartMoneyTone,
    };
  });

  return CACHED_UNIVERSE;
}

export function runLocalScreener(filter: ScreenerFilter): ScreenerRow[] {
  const rows = getFullScreenerUniverse();
  const q = filter.search.trim().toLowerCase();

  return rows
    .filter((r) => {
      if (filter.category !== "all" && r.category !== filter.category) return false;
      if (q && !r.symbol.toLowerCase().includes(q) && !r.name.toLowerCase().includes(q) && !r.sector.toLowerCase().includes(q)) {
        return false;
      }
      if (filter.minUpsidePct !== null && (r.upsidePct === null || r.upsidePct < filter.minUpsidePct)) {
        return false;
      }
      if (filter.minPiotroski !== null && (r.piotroskiScore === null || r.piotroskiScore < filter.minPiotroski)) {
        return false;
      }
      if (filter.minAltmanZ !== null && (r.altmanZ === null || r.altmanZ < filter.minAltmanZ)) {
        return false;
      }
      if (filter.minSeasonalWinRate !== null && r.seasonal30dWinRate < filter.minSeasonalWinRate) {
        return false;
      }
      if (filter.onlyInsiderBuys && r.insiderBuysCount === 0) return false;
      if (filter.onlyInsiderCluster && !r.hasInsiderClusterBuy) return false;
      return true;
    })
    .sort((a, b) => (b.upsidePct ?? -999) - (a.upsidePct ?? -999));
}
