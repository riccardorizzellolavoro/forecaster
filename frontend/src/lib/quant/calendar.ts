/**
 * Unified Upcoming Calendar Engine (Earnings & Dividends) + Revenue Actual vs. Estimate
 * + CSV/JSON Export + Polymarket Gamma API Adapter.
 */

export interface EpsHistoryPoint {
  quarter: string;
  estimate: number;
  actual: number;
  surprisePct: number;
  beat: boolean;
}

export interface RevenueHistoryPoint {
  quarter: string;
  estimateB: number;
  actualB: number;
  surprisePct: number;
  beat: boolean;
}

export interface AnalystRatings {
  strongBuy: number;
  buy: number;
  hold: number;
  sell: number;
  strongSell: number;
}

export interface PolymarketEventOdds {
  question: string;
  yesProbabilityPct: number;
  noProbabilityPct: number;
  volumeUsd: number;
  marketUrl: string;
  source: "Polymarket Gamma Live" | "Local SQLite Seed";
}

export interface EarningsCalendarEvent {
  id: string;
  symbol: string;
  ticker: string;
  companyName: string;
  date: string; // YYYY-MM-DD (Dec 2026)
  timeOfDay: "BMO" | "AMC";
  market: "US" | "EU" | "Asia";
  sector: string;
  marketCapB: number;
  epsEstimate: number;
  revenueEstimateB: number;
  historicalBeatRatePct: number;
  historicalRevenueBeatRatePct: number;
  epsHistory: EpsHistoryPoint[];
  revenueHistory: RevenueHistoryPoint[];
  analystRatings: AnalystRatings;
  polymarket: PolymarketEventOdds;
}

export interface DividendCalendarEvent {
  id: string;
  symbol: string;
  ticker: string;
  companyName: string;
  exDate: string;
  payDate: string;
  market: "US" | "EU";
  sector: string;
  marketCapB: number;
  payoutAmount: number;
  annualYieldPct: number;
  frequency: "Quarterly" | "Annual";
  yieldHistory: Array<{ year: string; yieldPct: number; annualDiv: number }>;
}

export function computeBeatRatePct<T extends { beat: boolean }>(history: T[]): number {
  if (history.length === 0) return 0;
  const beats = history.filter((h) => h.beat).length;
  return Number(((beats / history.length) * 100).toFixed(1));
}

function buildRevHistory(
  epsHistory: EpsHistoryPoint[],
  latestRevEstB: number,
  seedOffset: number
): RevenueHistoryPoint[] {
  const n = epsHistory.length;
  return epsHistory.map((ep, idx) => {
    const scale = 0.78 + (idx / Math.max(n - 1, 1)) * 0.2;
    const estB = Number((latestRevEstB * scale).toFixed(2));
    // Deterministic revenue surprise correlated with EPS beat + slight variance
    const surpriseFactor = ep.beat
      ? 0.012 + (((idx + seedOffset) % 4) * 0.008)
      : idx % 2 === 0
      ? -0.011
      : 0.004;
    const actB = Number((estB * (1 + surpriseFactor)).toFixed(2));
    const surprisePct = Number((((actB - estB) / Math.max(estB, 0.01)) * 100).toFixed(2));
    return {
      quarter: ep.quarter,
      estimateB: estB,
      actualB: actB,
      surprisePct,
      beat: actB >= estB,
    };
  });
}

type RawEarningsSeed = Omit<
  EarningsCalendarEvent,
  "revenueHistory" | "historicalRevenueBeatRatePct"
>;

const RAW_EARNINGS: RawEarningsSeed[] = [
  {
    id: "earn-nvda-20261210",
    symbol: "NASDAQ:NVDA",
    ticker: "NVDA",
    companyName: "NVIDIA Corp.",
    date: "2026-12-10",
    timeOfDay: "AMC",
    market: "US",
    sector: "Semiconductors",
    marketCapB: 3778,
    epsEstimate: 1.04,
    revenueEstimateB: 45.8,
    historicalBeatRatePct: 100,
    epsHistory: [
      { quarter: "Q1 '25", estimate: 0.56, actual: 0.61, surprisePct: 8.9, beat: true },
      { quarter: "Q2 '25", estimate: 0.64, actual: 0.68, surprisePct: 6.3, beat: true },
      { quarter: "Q3 '25", estimate: 0.75, actual: 0.81, surprisePct: 8.0, beat: true },
      { quarter: "Q4 '25", estimate: 0.84, actual: 0.89, surprisePct: 6.0, beat: true },
      { quarter: "Q1 '26", estimate: 0.89, actual: 0.94, surprisePct: 5.6, beat: true },
      { quarter: "Q2 '26", estimate: 0.94, actual: 0.98, surprisePct: 4.3, beat: true },
      { quarter: "Q3 '26", estimate: 0.99, actual: 1.03, surprisePct: 4.0, beat: true },
    ],
    analystRatings: { strongBuy: 41, buy: 14, hold: 4, sell: 0, strongSell: 0 },
    polymarket: {
      question: "Will NVIDIA (NVDA) beat Q4 2026 EPS & guide above consensus?",
      yesProbabilityPct: 81,
      noProbabilityPct: 19,
      volumeUsd: 4_290_000,
      marketUrl: "https://polymarket.com/markets?_q=NVDA",
      source: "Local SQLite Seed",
    },
  },
  {
    id: "earn-aapl-20261214",
    symbol: "NASDAQ:AAPL",
    ticker: "AAPL",
    companyName: "Apple Inc.",
    date: "2026-12-14",
    timeOfDay: "AMC",
    market: "US",
    sector: "Technology",
    marketCapB: 3747,
    epsEstimate: 2.38,
    revenueEstimateB: 124.2,
    historicalBeatRatePct: 85.7,
    epsHistory: [
      { quarter: "Q1 '25", estimate: 1.50, actual: 1.53, surprisePct: 2.0, beat: true },
      { quarter: "Q2 '25", estimate: 1.35, actual: 1.40, surprisePct: 3.7, beat: true },
      { quarter: "Q3 '25", estimate: 1.60, actual: 1.64, surprisePct: 2.5, beat: true },
      { quarter: "Q4 '25", estimate: 2.35, actual: 2.40, surprisePct: 2.1, beat: true },
      { quarter: "Q1 '26", estimate: 1.62, actual: 1.60, surprisePct: -1.2, beat: false },
      { quarter: "Q2 '26", estimate: 1.52, actual: 1.59, surprisePct: 4.6, beat: true },
      { quarter: "Q3 '26", estimate: 1.74, actual: 1.82, surprisePct: 4.6, beat: true },
    ],
    analystRatings: { strongBuy: 22, buy: 14, hold: 10, sell: 2, strongSell: 0 },
    polymarket: {
      question: "Will Apple (AAPL) beat Q4 2026 consensus EPS of $2.38?",
      yesProbabilityPct: 74,
      noProbabilityPct: 26,
      volumeUsd: 1_840_000,
      marketUrl: "https://polymarket.com/markets?_q=AAPL",
      source: "Local SQLite Seed",
    },
  },
  {
    id: "earn-msft-20261216",
    symbol: "NASDAQ:MSFT",
    ticker: "MSFT",
    companyName: "Microsoft Corp.",
    date: "2026-12-16",
    timeOfDay: "AMC",
    market: "US",
    sector: "Software & Cloud",
    marketCapB: 3441,
    epsEstimate: 3.46,
    revenueEstimateB: 73.4,
    historicalBeatRatePct: 100,
    epsHistory: [
      { quarter: "Q1 '25", estimate: 2.82, actual: 2.94, surprisePct: 4.3, beat: true },
      { quarter: "Q2 '25", estimate: 2.93, actual: 2.95, surprisePct: 0.7, beat: true },
      { quarter: "Q3 '25", estimate: 3.10, actual: 3.30, surprisePct: 6.5, beat: true },
      { quarter: "Q4 '25", estimate: 3.11, actual: 3.23, surprisePct: 3.9, beat: true },
      { quarter: "Q1 '26", estimate: 3.20, actual: 3.31, surprisePct: 3.4, beat: true },
      { quarter: "Q2 '26", estimate: 3.28, actual: 3.38, surprisePct: 3.0, beat: true },
      { quarter: "Q3 '26", estimate: 3.36, actual: 3.44, surprisePct: 2.4, beat: true },
    ],
    analystRatings: { strongBuy: 38, buy: 15, hold: 3, sell: 0, strongSell: 0 },
    polymarket: {
      question: "Will Microsoft (MSFT) beat Q4 2026 EPS estimate?",
      yesProbabilityPct: 77,
      noProbabilityPct: 23,
      volumeUsd: 1_460_000,
      marketUrl: "https://polymarket.com/markets?_q=MSFT",
      source: "Local SQLite Seed",
    },
  },
  {
    id: "earn-googl-20261217",
    symbol: "NASDAQ:GOOGL",
    ticker: "GOOGL",
    companyName: "Alphabet Inc.",
    date: "2026-12-17",
    timeOfDay: "AMC",
    market: "US",
    sector: "Technology",
    marketCapB: 2310,
    epsEstimate: 2.28,
    revenueEstimateB: 99.1,
    historicalBeatRatePct: 85.7,
    epsHistory: [
      { quarter: "Q1 '25", estimate: 1.51, actual: 1.89, surprisePct: 25.2, beat: true },
      { quarter: "Q2 '25", estimate: 1.84, actual: 1.89, surprisePct: 2.7, beat: true },
      { quarter: "Q3 '25", estimate: 1.85, actual: 2.12, surprisePct: 14.6, beat: true },
      { quarter: "Q4 '25", estimate: 2.13, actual: 2.15, surprisePct: 0.9, beat: true },
      { quarter: "Q1 '26", estimate: 2.08, actual: 2.05, surprisePct: -1.4, beat: false },
      { quarter: "Q2 '26", estimate: 2.14, actual: 2.24, surprisePct: 4.7, beat: true },
      { quarter: "Q3 '26", estimate: 2.21, actual: 2.34, surprisePct: 5.9, beat: true },
    ],
    analystRatings: { strongBuy: 33, buy: 16, hold: 7, sell: 0, strongSell: 0 },
    polymarket: {
      question: "Will Alphabet (GOOGL) beat Q4 2026 EPS estimate?",
      yesProbabilityPct: 72,
      noProbabilityPct: 28,
      volumeUsd: 1_120_000,
      marketUrl: "https://polymarket.com/markets?_q=GOOGL",
      source: "Local SQLite Seed",
    },
  },
  {
    id: "earn-amzn-20261218",
    symbol: "NASDAQ:AMZN",
    ticker: "AMZN",
    companyName: "Amazon.com Inc.",
    date: "2026-12-18",
    timeOfDay: "AMC",
    market: "US",
    sector: "Consumer & Cloud",
    marketCapB: 2295,
    epsEstimate: 1.84,
    revenueEstimateB: 188.6,
    historicalBeatRatePct: 100,
    epsHistory: [
      { quarter: "Q1 '25", estimate: 0.83, actual: 0.98, surprisePct: 18.1, beat: true },
      { quarter: "Q2 '25", estimate: 1.03, actual: 1.26, surprisePct: 22.3, beat: true },
      { quarter: "Q3 '25", estimate: 1.14, actual: 1.43, surprisePct: 25.4, beat: true },
      { quarter: "Q4 '25", estimate: 1.49, actual: 1.62, surprisePct: 8.7, beat: true },
      { quarter: "Q1 '26", estimate: 1.54, actual: 1.68, surprisePct: 9.1, beat: true },
      { quarter: "Q2 '26", estimate: 1.64, actual: 1.76, surprisePct: 7.3, beat: true },
      { quarter: "Q3 '26", estimate: 1.72, actual: 1.88, surprisePct: 9.3, beat: true },
    ],
    analystRatings: { strongBuy: 44, buy: 12, hold: 2, sell: 0, strongSell: 0 },
    polymarket: {
      question: "Will Amazon (AMZN) beat Q4 2026 EPS estimate?",
      yesProbabilityPct: 79,
      noProbabilityPct: 21,
      volumeUsd: 1_590_000,
      marketUrl: "https://polymarket.com/markets?_q=AMZN",
      source: "Local SQLite Seed",
    },
  },
  {
    id: "earn-meta-20261221",
    symbol: "NASDAQ:META",
    ticker: "META",
    companyName: "Meta Platforms Inc.",
    date: "2026-12-21",
    timeOfDay: "AMC",
    market: "US",
    sector: "Communication",
    marketCapB: 1580,
    epsEstimate: 6.62,
    revenueEstimateB: 49.4,
    historicalBeatRatePct: 85.7,
    epsHistory: [
      { quarter: "Q1 '25", estimate: 4.32, actual: 4.71, surprisePct: 9.0, beat: true },
      { quarter: "Q2 '25", estimate: 4.73, actual: 5.16, surprisePct: 9.1, beat: true },
      { quarter: "Q3 '25", estimate: 5.25, actual: 6.03, surprisePct: 14.9, beat: true },
      { quarter: "Q4 '25", estimate: 6.75, actual: 6.62, surprisePct: -1.9, beat: false },
      { quarter: "Q1 '26", estimate: 5.80, actual: 6.14, surprisePct: 5.9, beat: true },
      { quarter: "Q2 '26", estimate: 6.05, actual: 6.32, surprisePct: 4.5, beat: true },
      { quarter: "Q3 '26", estimate: 6.24, actual: 6.51, surprisePct: 4.3, beat: true },
    ],
    analystRatings: { strongBuy: 36, buy: 13, hold: 6, sell: 1, strongSell: 0 },
    polymarket: {
      question: "Will Meta Platforms (META) beat Q4 2026 EPS estimate?",
      yesProbabilityPct: 68,
      noProbabilityPct: 32,
      volumeUsd: 1_240_000,
      marketUrl: "https://polymarket.com/markets?_q=META",
      source: "Local SQLite Seed",
    },
  },
  {
    id: "earn-jpm-20261222",
    symbol: "NYSE:JPM",
    ticker: "JPM",
    companyName: "JPMorgan Chase & Co.",
    date: "2026-12-22",
    timeOfDay: "BMO",
    market: "US",
    sector: "Financials",
    marketCapB: 674,
    epsEstimate: 4.58,
    revenueEstimateB: 44.2,
    historicalBeatRatePct: 85.7,
    epsHistory: [
      { quarter: "Q1 '25", estimate: 4.11, actual: 4.44, surprisePct: 8.0, beat: true },
      { quarter: "Q2 '25", estimate: 4.19, actual: 4.26, surprisePct: 1.7, beat: true },
      { quarter: "Q3 '25", estimate: 4.01, actual: 4.37, surprisePct: 9.0, beat: true },
      { quarter: "Q4 '25", estimate: 4.12, actual: 4.48, surprisePct: 8.7, beat: true },
      { quarter: "Q1 '26", estimate: 4.40, actual: 4.52, surprisePct: 2.7, beat: true },
      { quarter: "Q2 '26", estimate: 4.52, actual: 4.45, surprisePct: -1.5, beat: false },
      { quarter: "Q3 '26", estimate: 4.44, actual: 4.62, surprisePct: 4.1, beat: true },
    ],
    analystRatings: { strongBuy: 16, buy: 10, hold: 8, sell: 1, strongSell: 0 },
    polymarket: {
      question: "Will JPMorgan Chase (JPM) beat Q4 2026 EPS estimate?",
      yesProbabilityPct: 71,
      noProbabilityPct: 29,
      volumeUsd: 680_000,
      marketUrl: "https://polymarket.com/markets?_q=JPM",
      source: "Local SQLite Seed",
    },
  },
  {
    id: "earn-amd-20261214",
    symbol: "NASDAQ:AMD",
    ticker: "AMD",
    companyName: "Advanced Micro Devices",
    date: "2026-12-14",
    timeOfDay: "AMC",
    market: "US",
    sector: "Semiconductors",
    marketCapB: 231,
    epsEstimate: 1.48,
    revenueEstimateB: 8.9,
    historicalBeatRatePct: 71.4,
    epsHistory: [
      { quarter: "Q1 '25", estimate: 0.61, actual: 0.62, surprisePct: 1.6, beat: true },
      { quarter: "Q2 '25", estimate: 0.68, actual: 0.69, surprisePct: 1.5, beat: true },
      { quarter: "Q3 '25", estimate: 0.92, actual: 0.92, surprisePct: 0.0, beat: false },
      { quarter: "Q4 '25", estimate: 1.09, actual: 1.14, surprisePct: 4.6, beat: true },
      { quarter: "Q1 '26", estimate: 1.18, actual: 1.15, surprisePct: -2.5, beat: false },
      { quarter: "Q2 '26", estimate: 1.29, actual: 1.36, surprisePct: 5.4, beat: true },
      { quarter: "Q3 '26", estimate: 1.38, actual: 1.46, surprisePct: 5.8, beat: true },
    ],
    analystRatings: { strongBuy: 28, buy: 14, hold: 7, sell: 1, strongSell: 0 },
    polymarket: {
      question: "Will AMD beat Q4 2026 EPS & data-center revenue target?",
      yesProbabilityPct: 66,
      noProbabilityPct: 34,
      volumeUsd: 940_000,
      marketUrl: "https://polymarket.com/markets?_q=AMD",
      source: "Local SQLite Seed",
    },
  },
  {
    id: "earn-rivn-20261210",
    symbol: "NASDAQ:RIVN",
    ticker: "RIVN",
    companyName: "Rivian Automotive Inc.",
    date: "2026-12-10",
    timeOfDay: "AMC",
    market: "US",
    sector: "Consumer Discretionary",
    marketCapB: 18.4,
    epsEstimate: 0.16,
    revenueEstimateB: 2.15,
    historicalBeatRatePct: 57.1,
    epsHistory: [
      { quarter: "Q1 '25", estimate: -1.18, actual: -1.24, surprisePct: -5.1, beat: false },
      { quarter: "Q2 '25", estimate: -1.21, actual: -1.13, surprisePct: 6.6, beat: true },
      { quarter: "Q3 '25", estimate: -0.92, actual: -0.99, surprisePct: -7.6, beat: false },
      { quarter: "Q4 '25", estimate: -0.68, actual: -0.62, surprisePct: 8.8, beat: true },
      { quarter: "Q1 '26", estimate: -0.45, actual: -0.48, surprisePct: -6.7, beat: false },
      { quarter: "Q2 '26", estimate: -0.24, actual: -0.18, surprisePct: 25.0, beat: true },
      { quarter: "Q3 '26", estimate: 0.04, actual: 0.14, surprisePct: 250.0, beat: true },
    ],
    analystRatings: { strongBuy: 9, buy: 7, hold: 11, sell: 2, strongSell: 1 },
    polymarket: {
      question: "Will Rivian (RIVN) stay GAAP profitable in Q4 2026?",
      yesProbabilityPct: 63,
      noProbabilityPct: 37,
      volumeUsd: 520_000,
      marketUrl: "https://polymarket.com/markets?_q=RIVN",
      source: "Local SQLite Seed",
    },
  },
  {
    id: "earn-se-20261217",
    symbol: "NYSE:SE",
    ticker: "SE",
    companyName: "Sea Limited",
    date: "2026-12-17",
    timeOfDay: "BMO",
    market: "Asia",
    sector: "Consumer & Cloud",
    marketCapB: 58.4,
    epsEstimate: 0.56,
    revenueEstimateB: 5.62,
    historicalBeatRatePct: 71.4,
    epsHistory: [
      { quarter: "Q1 '25", estimate: -0.02, actual: 0.01, surprisePct: 150.0, beat: true },
      { quarter: "Q2 '25", estimate: -0.14, actual: -0.16, surprisePct: -14.3, beat: false },
      { quarter: "Q3 '25", estimate: -0.10, actual: -0.11, surprisePct: -10.0, beat: false },
      { quarter: "Q4 '25", estimate: -0.09, actual: -0.07, surprisePct: 22.2, beat: true },
      { quarter: "Q1 '26", estimate: -0.06, actual: -0.05, surprisePct: 16.7, beat: true },
      { quarter: "Q2 '26", estimate: -0.04, actual: -0.02, surprisePct: 50.0, beat: true },
      { quarter: "Q3 '26", estimate: 0.34, actual: 0.49, surprisePct: 44.1, beat: true },
    ],
    analystRatings: { strongBuy: 18, buy: 11, hold: 5, sell: 0, strongSell: 0 },
    polymarket: {
      question: "Will Sea Limited (SE) beat Q4 2026 EPS consensus?",
      yesProbabilityPct: 69,
      noProbabilityPct: 31,
      volumeUsd: 410_000,
      marketUrl: "https://polymarket.com/markets?_q=SE",
      source: "Local SQLite Seed",
    },
  },
];

export const UPCOMING_EARNINGS: EarningsCalendarEvent[] = RAW_EARNINGS.map((item, idx) => {
  const revenueHistory = buildRevHistory(item.epsHistory, item.revenueEstimateB, idx);
  return {
    ...item,
    revenueHistory,
    historicalRevenueBeatRatePct: computeBeatRatePct(revenueHistory),
  };
});

export const UPCOMING_DIVIDENDS: DividendCalendarEvent[] = [
  {
    id: "div-aapl-20261211",
    symbol: "NASDAQ:AAPL",
    ticker: "AAPL",
    companyName: "Apple Inc.",
    exDate: "2026-12-11",
    payDate: "2026-12-18",
    market: "US",
    sector: "Technology",
    marketCapB: 3747,
    payoutAmount: 0.26,
    annualYieldPct: 0.42,
    frequency: "Quarterly",
    yieldHistory: [
      { year: "2021", yieldPct: 0.58, annualDiv: 0.87 },
      { year: "2022", yieldPct: 0.62, annualDiv: 0.91 },
      { year: "2023", yieldPct: 0.52, annualDiv: 0.95 },
      { year: "2024", yieldPct: 0.46, annualDiv: 0.99 },
      { year: "2025", yieldPct: 0.44, annualDiv: 1.02 },
      { year: "2026", yieldPct: 0.42, annualDiv: 1.04 },
    ],
  },
  {
    id: "div-msft-20261216",
    symbol: "NASDAQ:MSFT",
    ticker: "MSFT",
    companyName: "Microsoft Corp.",
    exDate: "2026-12-16",
    payDate: "2026-12-28",
    market: "US",
    sector: "Software & Cloud",
    marketCapB: 3441,
    payoutAmount: 0.86,
    annualYieldPct: 0.74,
    frequency: "Quarterly",
    yieldHistory: [
      { year: "2021", yieldPct: 0.78, annualDiv: 2.30 },
      { year: "2022", yieldPct: 0.96, annualDiv: 2.54 },
      { year: "2023", yieldPct: 0.82, annualDiv: 2.79 },
      { year: "2024", yieldPct: 0.73, annualDiv: 3.08 },
      { year: "2025", yieldPct: 0.75, annualDiv: 3.32 },
      { year: "2026", yieldPct: 0.74, annualDiv: 3.44 },
    ],
  },
  {
    id: "div-jpm-20261215",
    symbol: "NYSE:JPM",
    ticker: "JPM",
    companyName: "JPMorgan Chase & Co.",
    exDate: "2026-12-15",
    payDate: "2026-12-30",
    market: "US",
    sector: "Financials",
    marketCapB: 674,
    payoutAmount: 1.30,
    annualYieldPct: 2.18,
    frequency: "Quarterly",
    yieldHistory: [
      { year: "2021", yieldPct: 2.42, annualDiv: 3.80 },
      { year: "2022", yieldPct: 3.12, annualDiv: 4.00 },
      { year: "2023", yieldPct: 2.74, annualDiv: 4.10 },
      { year: "2024", yieldPct: 2.28, annualDiv: 4.65 },
      { year: "2025", yieldPct: 2.22, annualDiv: 5.00 },
      { year: "2026", yieldPct: 2.18, annualDiv: 5.20 },
    ],
  },
  {
    id: "div-googl-20261218",
    symbol: "NASDAQ:GOOGL",
    ticker: "GOOGL",
    companyName: "Alphabet Inc.",
    exDate: "2026-12-18",
    payDate: "2026-12-29",
    market: "US",
    sector: "Technology",
    marketCapB: 2310,
    payoutAmount: 0.21,
    annualYieldPct: 0.45,
    frequency: "Quarterly",
    yieldHistory: [
      { year: "2021", yieldPct: 0.0, annualDiv: 0.0 },
      { year: "2022", yieldPct: 0.0, annualDiv: 0.0 },
      { year: "2023", yieldPct: 0.0, annualDiv: 0.0 },
      { year: "2024", yieldPct: 0.44, annualDiv: 0.80 },
      { year: "2025", yieldPct: 0.44, annualDiv: 0.82 },
      { year: "2026", yieldPct: 0.45, annualDiv: 0.84 },
    ],
  },
  {
    id: "div-meta-20261221",
    symbol: "NASDAQ:META",
    ticker: "META",
    companyName: "Meta Platforms Inc.",
    exDate: "2026-12-21",
    payDate: "2026-12-30",
    market: "US",
    sector: "Communication",
    marketCapB: 1580,
    payoutAmount: 0.52,
    annualYieldPct: 0.34,
    frequency: "Quarterly",
    yieldHistory: [
      { year: "2021", yieldPct: 0.0, annualDiv: 0.0 },
      { year: "2022", yieldPct: 0.0, annualDiv: 0.0 },
      { year: "2023", yieldPct: 0.0, annualDiv: 0.0 },
      { year: "2024", yieldPct: 0.36, annualDiv: 2.00 },
      { year: "2025", yieldPct: 0.35, annualDiv: 2.04 },
      { year: "2026", yieldPct: 0.34, annualDiv: 2.08 },
    ],
  },
];

export function findEarningsForSymbol(symbol: string): EarningsCalendarEvent | null {
  const s = symbol.toUpperCase();
  return (
    UPCOMING_EARNINGS.find((e) => e.symbol === s || e.ticker === s.split(":").pop()) ?? null
  );
}

export function serializeCalendarToCsv(
  eventType: "earnings" | "dividends",
  earnings: EarningsCalendarEvent[],
  dividends: DividendCalendarEvent[]
): string {
  if (eventType === "earnings") {
    const header = "Date,Time,Symbol,Company,Market,Sector,MarketCapB,EpsEst,RevEstB,EpsBeatRatePct,RevBeatRatePct,PolymarketYesPct";
    const lines = earnings.map((e) =>
      [
        e.date,
        e.timeOfDay,
        e.symbol,
        `"${e.companyName.replace(/"/g, '""')}"`,
        e.market,
        `"${e.sector}"`,
        e.marketCapB,
        e.epsEstimate,
        e.revenueEstimateB,
        e.historicalBeatRatePct,
        e.historicalRevenueBeatRatePct,
        e.polymarket.yesProbabilityPct,
      ].join(",")
    );
    return [header, ...lines].join("\n");
  }
  const header = "ExDate,PayDate,Symbol,Company,Market,Sector,MarketCapB,PayoutUsd,AnnualYieldPct,Frequency";
  const lines = dividends.map((d) =>
    [
      d.exDate,
      d.payDate,
      d.symbol,
      `"${d.companyName.replace(/"/g, '""')}"`,
      d.market,
      `"${d.sector}"`,
      d.marketCapB,
      d.payoutAmount,
      d.annualYieldPct,
      d.frequency,
    ].join(",")
  );
  return [header, ...lines].join("\n");
}

export async function fetchLivePolymarketOdds(
  fallback: PolymarketEventOdds,
  ticker: string,
  companyName: string
): Promise<PolymarketEventOdds> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(
      `https://gamma-api.polymarket.com/events?active=true&closed=false&limit=25`,
      { signal: controller.signal }
    );
    if (!res.ok) return fallback;
    const events = (await res.json()) as Array<{
      title?: string;
      slug?: string;
      volume?: number | string;
      markets?: Array<{ question?: string; outcomePrices?: string | string[] }>;
    }>;
    const needleTicker = ticker.toLowerCase();
    const needleName = companyName.split(" ")[0].toLowerCase();

    const matched = events.find((ev) => {
      const hay = `${ev.title || ""} ${ev.markets?.[0]?.question || ""}`.toLowerCase();
      return hay.includes(needleTicker) || (needleName.length > 3 && hay.includes(needleName));
    });
    if (!matched || !matched.markets?.[0]) return fallback;

    const rawPrices = matched.markets[0].outcomePrices;
    const parsedPrices: string[] =
      typeof rawPrices === "string"
        ? JSON.parse(rawPrices)
        : Array.isArray(rawPrices)
        ? rawPrices
        : [];
    const yesProb = Math.round(Number(parsedPrices[0] || 0.5) * 100);
    if (!Number.isFinite(yesProb) || yesProb <= 0 || yesProb >= 100) return fallback;

    return {
      question: matched.markets[0].question || matched.title || fallback.question,
      yesProbabilityPct: yesProb,
      noProbabilityPct: 100 - yesProb,
      volumeUsd: Number(matched.volume || fallback.volumeUsd),
      marketUrl: matched.slug
        ? `https://polymarket.com/event/${matched.slug}`
        : fallback.marketUrl,
      source: "Polymarket Gamma Live",
    };
  } catch {
    return fallback;
  } finally {
    clearTimeout(timeout);
  }
}
