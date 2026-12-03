/**
 * Local Macro Quant Engine:
 *   1. Sector Map: All 11 S&P 500 Sector ETFs normalized relative performance (1M/3M/6M/1Y),
 *      per-sector Market Mood Meter scores, and derived Economic Cycle Phase.
 *   2. Index Rankings: Weighted-average Composite Fair Value %, Rule of 40, and Market Mood
 *      across S&P 500, NASDAQ 100, Dow Jones, DAX 40, and FTSE MIB with sector drilldowns.
 */

import { computeMoodAndDrawdown } from "./moodDrawdown";
import { generate30YearSeries } from "./seasonality";

export type MacroTimeframe = "1M" | "3M" | "6M" | "1Y";

export interface SectorDef {
  symbol: string;
  ticker: string;
  name: string;
  shortName: string;
  color: string;
  group: "cyclical" | "defensive" | "sensitive";
}

export const SP500_SECTORS: SectorDef[] = [
  { symbol: "AMEX:XLK", ticker: "XLK", name: "Technology", shortName: "Tech", color: "#3B82F6", group: "cyclical" },
  { symbol: "AMEX:XLF", ticker: "XLF", name: "Financials", shortName: "Financials", color: "#10B981", group: "cyclical" },
  { symbol: "AMEX:XLV", ticker: "XLV", name: "Health Care", shortName: "Health", color: "#8B5CF6", group: "defensive" },
  { symbol: "AMEX:XLE", ticker: "XLE", name: "Energy", shortName: "Energy", color: "#F59E0B", group: "sensitive" },
  { symbol: "AMEX:XLI", ticker: "XLI", name: "Industrials", shortName: "Industrials", color: "#06B6D4", group: "cyclical" },
  { symbol: "AMEX:XLY", ticker: "XLY", name: "Consumer Discretionary", shortName: "Cons Disc", color: "#EC4899", group: "cyclical" },
  { symbol: "AMEX:XLP", ticker: "XLP", name: "Consumer Staples", shortName: "Staples", color: "#84CC16", group: "defensive" },
  { symbol: "AMEX:XLU", ticker: "XLU", name: "Utilities", shortName: "Utilities", color: "#94A3B8", group: "defensive" },
  { symbol: "AMEX:XLB", ticker: "XLB", name: "Materials", shortName: "Materials", color: "#F97316", group: "sensitive" },
  { symbol: "AMEX:XLRE", ticker: "XLRE", name: "Real Estate", shortName: "Real Estate", color: "#14B8A6", group: "defensive" },
  { symbol: "AMEX:XLC", ticker: "XLC", name: "Communication Services", shortName: "Comm Svcs", color: "#F43F5E", group: "cyclical" },
];

export interface SectorPerformanceRow {
  symbol: string;
  ticker: string;
  name: string;
  shortName: string;
  color: string;
  group: SectorDef["group"];
  returnPct: number;
  mmmScore: number;
  mmmZone: string;
  normalizedSeries: number[];
}

export interface EconomicCycleInfo {
  phase: "Early Expansion" | "Mid-Cycle" | "Late-Cycle" | "Contraction";
  confidencePct: number;
  cyclicalAvgPct: number;
  defensiveAvgPct: number;
  spreadPct: number;
  summary: string;
  leadingSectors: string[];
  laggingSectors: string[];
}

export interface SectorMapResult {
  timeframe: MacroTimeframe;
  dates: string[];
  sectors: SectorPerformanceRow[];
  cycle: EconomicCycleInfo;
}

const TIMEFRAME_BARS: Record<MacroTimeframe, number> = {
  "1M": 22,
  "3M": 64,
  "6M": 128,
  "1Y": 252,
};

export function computeSectorMap(timeframe: MacroTimeframe = "3M"): SectorMapResult {
  const bars = TIMEFRAME_BARS[timeframe];
  const baseSeries = generate30YearSeries("AMEX:XLK").slice(-bars);
  const dates = baseSeries.map((p) => p.date);

  const sectors: SectorPerformanceRow[] = SP500_SECTORS.map((sec) => {
    const raw = generate30YearSeries(sec.symbol).slice(-bars);
    const startPx = raw[0]?.close || 100;
    const normalizedSeries = raw.map((p) => Number((((p.close / startPx) - 1) * 100).toFixed(2)));
    const returnPct = normalizedSeries[normalizedSeries.length - 1] ?? 0;
    const mood = computeMoodAndDrawdown(sec.symbol);

    return {
      symbol: sec.symbol,
      ticker: sec.ticker,
      name: sec.name,
      shortName: sec.shortName,
      color: sec.color,
      group: sec.group,
      returnPct,
      mmmScore: mood.currentMmm,
      mmmZone: mood.zone,
      normalizedSeries,
    };
  });

  const sorted = [...sectors].sort((a, b) => b.returnPct - a.returnPct);
  const cyclicals = sectors.filter((s) => s.group === "cyclical");
  const defensives = sectors.filter((s) => s.group === "defensive");
  const sensitives = sectors.filter((s) => s.group === "sensitive");

  const cyclicalAvg =
    cyclicals.reduce((s, x) => s + x.returnPct, 0) / Math.max(cyclicals.length, 1);
  const defensiveAvg =
    defensives.reduce((s, x) => s + x.returnPct, 0) / Math.max(defensives.length, 1);
  const sensitiveAvg =
    sensitives.reduce((s, x) => s + x.returnPct, 0) / Math.max(sensitives.length, 1);
  const spread = cyclicalAvg - defensiveAvg;

  let phase: EconomicCycleInfo["phase"] = "Mid-Cycle";
  let summary =
    "Broad leadership across Technology, Financials, and Industrials signals healthy mid-cycle expansion.";

  if (spread >= 4.0) {
    phase = "Early Expansion";
    summary =
      "High-beta cyclicals and Financials are sharply outperforming defensive staples and utilities.";
  } else if (spread >= 0.5) {
    phase = "Mid-Cycle";
    summary =
      "Constructive risk appetite with cyclical growth outpacing defensives while breadth stays balanced.";
  } else if (sensitiveAvg > cyclicalAvg && spread > -3.5) {
    phase = "Late-Cycle";
    summary =
      "Inflation-sensitive Energy & Materials are strengthening as cyclical momentum moderates.";
  } else {
    phase = "Contraction";
    summary =
      "Defensive Health Care, Consumer Staples, and Utilities lead relative strength amid risk-off rotation.";
  }

  return {
    timeframe,
    dates,
    sectors,
    cycle: {
      phase,
      confidencePct: Math.min(92, Math.max(58, Math.round(64 + Math.abs(spread) * 3.8))),
      cyclicalAvgPct: Number(cyclicalAvg.toFixed(2)),
      defensiveAvgPct: Number(defensiveAvg.toFixed(2)),
      spreadPct: Number(spread.toFixed(2)),
      summary,
      leadingSectors: sorted.slice(0, 3).map((s) => s.ticker),
      laggingSectors: sorted.slice(-3).reverse().map((s) => s.ticker),
    },
  };
}

// ==================== INDEX RANKINGS ====================

export interface IndexSectorWeight {
  sector: string;
  weightPct: number;
  fairValueUpsidePct: number;
  ruleOf40: number;
  mmmScore: number;
  topHoldings: string[];
}

export interface IndexRankingRow {
  symbol: string;
  name: string;
  region: string;
  constituents: number;
  weightedFairValuePct: number;
  avgRuleOf40: number;
  mmmScore: number;
  mmmZone: string;
  valuationVerdict: "Undervalued" | "Fairly Valued" | "Stretched";
  sectors: IndexSectorWeight[];
}

interface IndexBlueprint {
  symbol: string;
  name: string;
  region: string;
  constituents: number;
  sectors: Array<{
    sector: string;
    weightPct: number;
    fairValueUpsidePct: number;
    ruleOf40: number;
    etfSymbol: string;
    topHoldings: string[];
  }>;
}

const INDEX_BLUEPRINTS: IndexBlueprint[] = [
  {
    symbol: "INDEX:FTSEMIB",
    name: "FTSE MIB",
    region: "Italy",
    constituents: 40,
    sectors: [
      { sector: "Financials", weightPct: 38.4, fairValueUpsidePct: 19.6, ruleOf40: 36.2, etfSymbol: "AMEX:XLF", topHoldings: ["UCG", "ISP", "G"] },
      { sector: "Utilities", weightPct: 18.2, fairValueUpsidePct: 14.2, ruleOf40: 24.8, etfSymbol: "AMEX:XLU", topHoldings: ["ENEL", "TRN", "SRG"] },
      { sector: "Consumer Discretionary", weightPct: 16.5, fairValueUpsidePct: 11.4, ruleOf40: 39.4, etfSymbol: "AMEX:XLY", topHoldings: ["RACE", "STLAM", "MONC"] },
      { sector: "Energy", weightPct: 13.9, fairValueUpsidePct: 18.1, ruleOf40: 29.6, etfSymbol: "AMEX:XLE", topHoldings: ["ENI", "TEN"] },
      { sector: "Industrials", weightPct: 13.0, fairValueUpsidePct: 13.8, ruleOf40: 31.5, etfSymbol: "AMEX:XLI", topHoldings: ["LDO", "PRY"] },
    ],
  },
  {
    symbol: "INDEX:DEU40",
    name: "DAX 40",
    region: "Germany",
    constituents: 40,
    sectors: [
      { sector: "Industrials", weightPct: 26.8, fairValueUpsidePct: 14.5, ruleOf40: 32.1, etfSymbol: "AMEX:XLI", topHoldings: ["SIE", "AIR", "RHM"] },
      { sector: "Technology", weightPct: 18.4, fairValueUpsidePct: 8.2, ruleOf40: 41.6, etfSymbol: "AMEX:XLK", topHoldings: ["SAP", "IFX"] },
      { sector: "Financials", weightPct: 19.2, fairValueUpsidePct: 16.4, ruleOf40: 34.0, etfSymbol: "AMEX:XLF", topHoldings: ["ALV", "MUV2", "DBK"] },
      { sector: "Consumer Discretionary", weightPct: 17.6, fairValueUpsidePct: 21.2, ruleOf40: 23.4, etfSymbol: "AMEX:XLY", topHoldings: ["MBG", "BMW", "ADS"] },
      { sector: "Health Care & Chem", weightPct: 18.0, fairValueUpsidePct: 11.9, ruleOf40: 27.8, etfSymbol: "AMEX:XLV", topHoldings: ["SHL", "BAS", "MRK"] },
    ],
  },
  {
    symbol: "FOREXCOM:NSXUSD",
    name: "NASDAQ 100",
    region: "United States",
    constituents: 100,
    sectors: [
      { sector: "Technology & Semis", weightPct: 51.2, fairValueUpsidePct: 11.8, ruleOf40: 54.6, etfSymbol: "AMEX:XLK", topHoldings: ["NVDA", "AAPL", "MSFT", "AMD"] },
      { sector: "Communication Services", weightPct: 16.4, fairValueUpsidePct: 14.6, ruleOf40: 42.1, etfSymbol: "AMEX:XLC", topHoldings: ["GOOGL", "META", "NFLX"] },
      { sector: "Consumer Discretionary", weightPct: 14.8, fairValueUpsidePct: 13.2, ruleOf40: 34.8, etfSymbol: "AMEX:XLY", topHoldings: ["AMZN", "TSLA", "BKNG"] },
      { sector: "Health Care", weightPct: 7.4, fairValueUpsidePct: 9.4, ruleOf40: 31.2, etfSymbol: "AMEX:XLV", topHoldings: ["ISRG", "AMGN", "VRTX"] },
      { sector: "Consumer Staples & Ind", weightPct: 10.2, fairValueUpsidePct: 3.1, ruleOf40: 26.5, etfSymbol: "AMEX:XLP", topHoldings: ["COST", "PEP", "HON"] },
    ],
  },
  {
    symbol: "FOREXCOM:SPXUSD",
    name: "S&P 500",
    region: "United States",
    constituents: 500,
    sectors: [
      { sector: "Technology", weightPct: 31.6, fairValueUpsidePct: 9.8, ruleOf40: 51.2, etfSymbol: "AMEX:XLK", topHoldings: ["AAPL", "NVDA", "MSFT"] },
      { sector: "Financials", weightPct: 13.4, fairValueUpsidePct: 11.2, ruleOf40: 33.4, etfSymbol: "AMEX:XLF", topHoldings: ["BRK.B", "JPM", "V"] },
      { sector: "Health Care", weightPct: 11.8, fairValueUpsidePct: 8.6, ruleOf40: 29.8, etfSymbol: "AMEX:XLV", topHoldings: ["LLY", "UNH", "JNJ"] },
      { sector: "Consumer Discretionary", weightPct: 10.6, fairValueUpsidePct: 10.4, ruleOf40: 31.9, etfSymbol: "AMEX:XLY", topHoldings: ["AMZN", "TSLA", "HD"] },
      { sector: "Communication Services", weightPct: 9.2, fairValueUpsidePct: 14.1, ruleOf40: 41.5, etfSymbol: "AMEX:XLC", topHoldings: ["GOOGL", "META"] },
      { sector: "Industrials & Other", weightPct: 23.4, fairValueUpsidePct: 4.2, ruleOf40: 25.4, etfSymbol: "AMEX:XLI", topHoldings: ["GE", "CAT", "XOM"] },
    ],
  },
  {
    symbol: "FOREXCOM:DJI",
    name: "Dow Jones",
    region: "United States",
    constituents: 30,
    sectors: [
      { sector: "Financials", weightPct: 23.8, fairValueUpsidePct: 7.4, ruleOf40: 31.2, etfSymbol: "AMEX:XLF", topHoldings: ["GS", "JPM", "V", "AXP"] },
      { sector: "Technology", weightPct: 20.4, fairValueUpsidePct: 5.8, ruleOf40: 43.8, etfSymbol: "AMEX:XLK", topHoldings: ["MSFT", "AAPL", "NVDA", "CRM"] },
      { sector: "Health Care", weightPct: 18.2, fairValueUpsidePct: 6.1, ruleOf40: 27.6, etfSymbol: "AMEX:XLV", topHoldings: ["UNH", "AMGN", "JNJ"] },
      { sector: "Industrials", weightPct: 15.6, fairValueUpsidePct: 2.9, ruleOf40: 24.4, etfSymbol: "AMEX:XLI", topHoldings: ["CAT", "HON", "BA"] },
      { sector: "Consumer & Energy", weightPct: 22.0, fairValueUpsidePct: 1.8, ruleOf40: 22.1, etfSymbol: "AMEX:XLP", topHoldings: ["HD", "MCD", "WMT", "CVX"] },
    ],
  },
];

export function computeIndexRankings(): IndexRankingRow[] {
  return INDEX_BLUEPRINTS.map((idx) => {
    const totalWeight = idx.sectors.reduce((s, x) => s + x.weightPct, 0) || 100;
    const weightedFv =
      idx.sectors.reduce((s, x) => s + x.fairValueUpsidePct * x.weightPct, 0) / totalWeight;
    const weightedR40 =
      idx.sectors.reduce((s, x) => s + x.ruleOf40 * x.weightPct, 0) / totalWeight;
    const idxMood = computeMoodAndDrawdown(idx.symbol);

    const sectors: IndexSectorWeight[] = idx.sectors.map((sec) => {
      const m = computeMoodAndDrawdown(sec.etfSymbol);
      return {
        sector: sec.sector,
        weightPct: sec.weightPct,
        fairValueUpsidePct: sec.fairValueUpsidePct,
        ruleOf40: sec.ruleOf40,
        mmmScore: m.currentMmm,
        topHoldings: sec.topHoldings,
      };
    });

    const valuationVerdict: IndexRankingRow["valuationVerdict"] =
      weightedFv >= 10 ? "Undervalued" : weightedFv >= 4 ? "Fairly Valued" : "Stretched";

    return {
      symbol: idx.symbol,
      name: idx.name,
      region: idx.region,
      constituents: idx.constituents,
      weightedFairValuePct: Number(weightedFv.toFixed(1)),
      avgRuleOf40: Number(weightedR40.toFixed(1)),
      mmmScore: idxMood.currentMmm,
      mmmZone: idxMood.zone,
      valuationVerdict,
      sectors,
    };
  }).sort((a, b) => b.weightedFairValuePct - a.weightedFairValuePct);
}
