/**
 * Local Multi-Mode Quantitative Screener Engine (6 Modes).
 * Modes:
 *   1. combo       — High-conviction alignment (Seasonality + Pattern + MMM + Fair Value)
 *   2. valuation   — Fair Value upside %, Piotroski F-Score, Rule of 40 (>=40), Altman Z
 *   3. pattern     — 4–5 Star Pattern Robustness & >70% projected directional probability
 *   4. seasonality — Upcoming 30-day seasonal windows (>75% win rate)
 *   5. mood        — Market Mood Meter extremes (<-70 Panic, >+70 FOMO, or active Divergences)
 *   6. breakeven   — Turnaround stocks: Net Income > 0 after >=5 consecutive losing quarters
 */

import { ALL_INSTRUMENTS, type MarketCategoryId } from "../markets";
import { getLocalCotSeries } from "./cot";
import { computeFundamentalsDetail } from "./fundamentals";
import { computeMoodAndDrawdown } from "./moodDrawdown";
import { getLatestNewsImpact, type PriceImpactTag } from "./news";
import { computeLocalPattern } from "./pattern";
import { computeLocalSeasonality } from "./seasonality";
import { getTradesForSymbol } from "./smartMoney";
import { computeLocalValuation } from "./valuation";

export type ScreenerMode =
  | "combo"
  | "valuation"
  | "pattern"
  | "seasonality"
  | "mood"
  | "breakeven";

export interface ScreenerRow {
  symbol: string;
  ticker: string;
  name: string;
  category: MarketCategoryId;
  sector: string;
  country: string;
  marketCapB: number;
  isEquity: boolean;
  price: number;
  change1dPct: number;
  fairValue: number | null;
  upsidePct: number | null;
  piotroskiScore: number | null;
  altmanZ: number | null;
  beneishM: number | null;
  ruleOf40: number | null;
  seasonal30dWinRate: number;
  seasonal30dAvgReturn: number;
  patternStars: number;
  patternDirection: "Bullish" | "Bearish" | "Neutral";
  patternBullishProb: number;
  patternDominantProb: number;
  patternAvgReturn: number;
  mmmScore: number;
  mmmZone: "Extreme Panic" | "Oversold" | "Neutral" | "Overbought" | "Extreme FOMO";
  mmmDivergence: "Bullish Divergence" | "Bearish Divergence" | null;
  isBreakeven: boolean;
  breakevenQuarter: string | null;
  consecutiveLossQuarters: number;
  latestNetIncomeM: number | null;
  insiderBuysCount: number;
  insiderBuysUsd: number;
  hasInsiderClusterBuy: boolean;
  cotSignal: "Bullish Extreme" | "Bearish Extreme" | "Neutral";
  smartMoneyLabel: string;
  smartMoneyTone: "emerald" | "rose" | "neutral";
  latestNewsImpact: PriceImpactTag;
  comboScore: number; // 0..100
  comboSignals: string[];
}

export interface ScreenerFilter {
  mode: ScreenerMode;
  minUpsidePct: number | null;
  minPiotroski: number | null;
  minRuleOf40: number | null;
  minAltmanZ: number | null;
  minSeasonalWinRate: number | null;
  minPatternStars: number | null;
  minPatternProb: number | null;
  moodFilter: "all" | "panic" | "fomo" | "divergence" | "extremes";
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
    const seas = computeLocalSeasonality(inst.symbol, 337, 2, 20);
    const pat = computeLocalPattern(inst.symbol, 30, 30);
    const mood = computeMoodAndDrawdown(inst.symbol);
    const fund = inst.isEquity ? computeFundamentalsDetail(inst.symbol) : null;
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

    const dominantProb = Math.max(pat.bullishProbabilityPct, pat.bearishProbabilityPct);

    // High-conviction Combo alignment score (0..100)
    let comboScore = 30;
    const comboSignals: string[] = [];
    if (seas.selected_window.win_rate_pct >= 65 && seas.selected_window.avg_return_pct > 0) {
      comboScore += 20;
      comboSignals.push(`30D Seasonal ${seas.selected_window.win_rate_pct.toFixed(0)}%`);
    }
    if (pat.direction === "Bullish" && pat.robustnessStars >= 3.5) {
      comboScore += 20;
      comboSignals.push(`Pattern ${pat.robustnessStars}★`);
    }
    if (mood.currentMmm <= -30 || mood.activeDivergence === "Bullish Divergence") {
      comboScore += 15;
      comboSignals.push(
        mood.activeDivergence === "Bullish Divergence"
          ? "MMM Bull Div"
          : `MMM ${mood.currentMmm.toFixed(0)}`
      );
    }
    if (val.mispricingPct !== null && val.mispricingPct >= 10) {
      comboScore += 15;
      comboSignals.push(`FV +${val.mispricingPct.toFixed(0)}%`);
    }
    if (hasCluster || cot.signal === "Bullish Extreme") {
      comboScore = Math.min(100, comboScore + 10);
      comboSignals.push("Smart Money");
    }

    return {
      symbol: inst.symbol,
      ticker: inst.ticker,
      name: inst.name,
      category: inst.category,
      sector: inst.sector,
      country: inst.country || "US",
      marketCapB: inst.marketCapB ?? 0,
      isEquity: inst.isEquity,
      price: inst.seedPrice,
      change1dPct: inst.change1dPct,
      fairValue: val.compositeFairValue,
      upsidePct: val.mispricingPct,
      piotroskiScore: val.piotroski?.score ?? null,
      altmanZ: val.altman?.zScore ?? null,
      beneishM: val.beneish?.mScore ?? null,
      ruleOf40: fund ? fund.latestRuleOf40 : null,
      seasonal30dWinRate: seas.selected_window.win_rate_pct,
      seasonal30dAvgReturn: seas.selected_window.avg_return_pct,
      patternStars: pat.robustnessStars,
      patternDirection: pat.direction,
      patternBullishProb: pat.bullishProbabilityPct,
      patternDominantProb: dominantProb,
      patternAvgReturn: pat.avgForwardReturnPct,
      mmmScore: mood.currentMmm,
      mmmZone: mood.zone,
      mmmDivergence: mood.activeDivergence,
      isBreakeven: fund?.breakeven.isBreakeven ?? false,
      breakevenQuarter: fund?.breakeven.breakevenQuarter ?? null,
      consecutiveLossQuarters: fund?.breakeven.consecutiveLossQuarters ?? 0,
      latestNetIncomeM: fund?.breakeven.latestNetIncomeM ?? null,
      insiderBuysCount: buys.length,
      insiderBuysUsd: buyUsd,
      hasInsiderClusterBuy: hasCluster,
      cotSignal: cot.signal,
      smartMoneyLabel,
      smartMoneyTone,
      latestNewsImpact: getLatestNewsImpact(inst.symbol),
      comboScore: Math.min(100, comboScore),
      comboSignals,
    };
  });

  return CACHED_UNIVERSE;
}

export function runLocalScreener(filter: ScreenerFilter): ScreenerRow[] {
  const rows = getFullScreenerUniverse();
  const q = filter.search.trim().toLowerCase();

  const filtered = rows.filter((r) => {
    if (filter.category !== "all" && r.category !== filter.category) return false;
    if (
      q &&
      !r.symbol.toLowerCase().includes(q) &&
      !r.name.toLowerCase().includes(q) &&
      !r.sector.toLowerCase().includes(q) &&
      !r.country.toLowerCase().includes(q)
    ) {
      return false;
    }

    // Mode-specific primary gates
    if (filter.mode === "breakeven") {
      if (!r.isBreakeven) return false;
    } else if (filter.mode === "valuation") {
      if (!r.isEquity) return false;
    } else if (filter.mode === "mood") {
      if (filter.moodFilter === "panic" && r.mmmScore > -70) return false;
      if (filter.moodFilter === "fomo" && r.mmmScore < 70) return false;
      if (filter.moodFilter === "divergence" && !r.mmmDivergence) return false;
      if (
        filter.moodFilter === "extremes" &&
        r.mmmScore > -50 &&
        r.mmmScore < 50 &&
        !r.mmmDivergence
      ) {
        return false;
      }
    }

    // Optional numeric / boolean filters
    if (filter.minUpsidePct !== null && (r.upsidePct === null || r.upsidePct < filter.minUpsidePct)) {
      return false;
    }
    if (filter.minPiotroski !== null && (r.piotroskiScore === null || r.piotroskiScore < filter.minPiotroski)) {
      return false;
    }
    if (filter.minRuleOf40 !== null && (r.ruleOf40 === null || r.ruleOf40 < filter.minRuleOf40)) {
      return false;
    }
    if (filter.minAltmanZ !== null && (r.altmanZ === null || r.altmanZ < filter.minAltmanZ)) {
      return false;
    }
    if (filter.minSeasonalWinRate !== null && r.seasonal30dWinRate < filter.minSeasonalWinRate) {
      return false;
    }
    if (filter.minPatternStars !== null && r.patternStars < filter.minPatternStars) {
      return false;
    }
    if (filter.minPatternProb !== null && r.patternDominantProb < filter.minPatternProb) {
      return false;
    }
    if (filter.onlyInsiderBuys && r.insiderBuysCount === 0) return false;
    if (filter.onlyInsiderCluster && !r.hasInsiderClusterBuy) return false;

    return true;
  });

  // Sort tailored to active screener mode
  return filtered.sort((a, b) => {
    switch (filter.mode) {
      case "combo":
        return b.comboScore - a.comboScore || (b.upsidePct ?? -999) - (a.upsidePct ?? -999);
      case "valuation":
        return (b.upsidePct ?? -999) - (a.upsidePct ?? -999);
      case "pattern":
        return b.patternStars - a.patternStars || b.patternDominantProb - a.patternDominantProb;
      case "seasonality":
        return b.seasonal30dWinRate - a.seasonal30dWinRate || b.seasonal30dAvgReturn - a.seasonal30dAvgReturn;
      case "mood":
        return Math.abs(b.mmmScore) - Math.abs(a.mmmScore);
      case "breakeven":
        return b.marketCapB - a.marketCapB;
      default:
        return b.comboScore - a.comboScore;
    }
  });
}
