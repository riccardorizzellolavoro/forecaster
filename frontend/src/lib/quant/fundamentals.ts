/**
 * Local Rule of 40, Financial Ratios & Raw Data (1Y / 5Y / 10Y CAGR),
 * Dedicated Company Profile, Value Generation (Share Analysis), KPI & Segments,
 * Qualitative Scoreboard, and Breakeven Turnaround Engine.
 */

import type { QualitativeScoreData } from "../db";
import { ALL_INSTRUMENTS, resolveInstrument } from "../markets";
import { computeLocalValuation } from "./valuation";

export interface CompanyProfile {
  symbol: string;
  companyName: string;
  ceo: string;
  headquarters: string;
  employees: number;
  website: string;
  sector: string;
  industry: string;
  founded: string;
  description: string;
}

export interface RuleOf40Period {
  period: string;
  revenueGrowthPct: number;
  fcfMarginPct: number;
  score: number;
}

export interface FinancialRatioItem {
  id: string;
  category: "Valuation" | "Profitability" | "Liquidity" | "Leverage";
  name: string;
  valueDisplay: string;
  benchmark: string;
  status: "Strong" | "Neutral" | "Watch";
}

export interface RawFinancialMetric {
  id: string;
  name: string;
  unit: "$M" | "$/sh" | "%";
  latestValue: number;
  cagr1yPct: number;
  cagr5yPct: number;
  cagr10yPct: number;
  history: Array<{ year: string; value: number }>;
}

export interface ValueGenerationPoint {
  year: string;
  sharesOutstandingM: number;
  netBuybackYieldPct: number;
  dividendYieldPct: number;
  shareholdersYieldPct: number;
}

export interface ValueGenerationSummary {
  latestSharesM: number;
  shareChange5yPct: number;
  shareChange10yPct: number;
  netBuybackYieldPct: number;
  dividendYieldPct: number;
  shareholdersYieldPct: number;
  status: "Cannibal (Buybacks)" | "Balanced" | "Dilutive";
  history: ValueGenerationPoint[]; // 10 years: FY17..FY26
}

export interface KpiBreakdownSlice {
  name: string;
  revenueM: number;
  sharePct: number;
  yoyGrowthPct: number;
  history: number[]; // FY22..FY26 in $M
}

export interface KpiSegmentsPayload {
  years: string[];
  segments: KpiBreakdownSlice[];
  geographies: KpiBreakdownSlice[];
  products: KpiBreakdownSlice[];
  source: string;
}

export interface QualitativePeerComparison {
  symbol: string;
  ticker: string;
  name: string;
  scores: QualitativeScoreData;
  averageScore: number;
}

export interface QuarterlyIncomePoint {
  quarter: string;
  revenueM: number;
  netIncomeM: number;
  fcfM: number;
}

export interface BreakevenProfile {
  symbol: string;
  ticker: string;
  name: string;
  sector: string;
  country: string;
  marketCapB: number;
  isBreakeven: boolean;
  consecutiveLossQuarters: number;
  breakevenQuarter: string | null;
  latestNetIncomeM: number;
  priorLossSumM: number;
  quarters: QuarterlyIncomePoint[];
}

export interface FundamentalsDetailResult {
  symbol: string;
  profile: CompanyProfile;
  ruleOf40Annual: RuleOf40Period[];
  ruleOf40Quarterly: RuleOf40Period[];
  latestRuleOf40: number;
  ratios: FinancialRatioItem[];
  rawMetrics: RawFinancialMetric[];
  valueGeneration: ValueGenerationSummary;
  kpiSegments: KpiSegmentsPayload;
  defaultQualitative: QualitativeScoreData;
  qualitativePeers: QualitativePeerComparison[];
  breakeven: BreakevenProfile;
}

const COMPANY_PROFILES: Record<string, Omit<CompanyProfile, "symbol" | "companyName">> = {
  AAPL: {
    ceo: "Tim Cook",
    headquarters: "Cupertino, California, US",
    employees: 164000,
    website: "https://www.apple.com",
    sector: "Technology",
    industry: "Consumer Electronics & Ecosystem Services",
    founded: "1976",
    description: "Designs, manufactures, and markets consumer devices, silicon, and high-margin digital Services worldwide.",
  },
  NVDA: {
    ceo: "Jensen Huang",
    headquarters: "Santa Clara, California, US",
    employees: 32500,
    website: "https://www.nvidia.com",
    sector: "Semiconductors",
    industry: "Accelerated Computing & AI Infrastructure",
    founded: "1993",
    description: "Full-stack accelerated computing leader powering global AI training, inference, networking, and CUDA software.",
  },
  MSFT: {
    ceo: "Satya Nadella",
    headquarters: "Redmond, Washington, US",
    employees: 228000,
    website: "https://www.microsoft.com",
    sector: "Software & Cloud",
    industry: "Enterprise Infrastructure & Productivity Cloud",
    founded: "1975",
    description: "Enterprise cloud (Azure), productivity suites (Microsoft 365 Copilot), developer tools, and operating systems.",
  },
  GOOGL: {
    ceo: "Sundar Pichai",
    headquarters: "Mountain View, California, US",
    employees: 182500,
    website: "https://abc.xyz",
    sector: "Technology",
    industry: "Search, Digital Advertising & Cloud AI",
    founded: "1998",
    description: "Global leader in search, YouTube video, Android, custom TPU cloud computing, and autonomous driving (Waymo).",
  },
  AMZN: {
    ceo: "Andrew Jassy",
    headquarters: "Seattle, Washington, US",
    employees: 1551000,
    website: "https://www.aboutamazon.com",
    sector: "Consumer & Cloud",
    industry: "E-Commerce, Logistics & Hyperscale Cloud",
    founded: "1994",
    description: "Operates global e-commerce fulfillment, high-margin Prime advertising, and Amazon Web Services (AWS).",
  },
  META: {
    ceo: "Mark Zuckerberg",
    headquarters: "Menlo Park, California, US",
    employees: 72400,
    website: "https://about.meta.com",
    sector: "Communication",
    industry: "Social Platforms & AI Advertising",
    founded: "2004",
    description: "Connects over 3.3B daily active users across Facebook, Instagram, WhatsApp, and Reality Labs wearables.",
  },
  AMD: {
    ceo: "Lisa Su",
    headquarters: "Santa Clara, California, US",
    employees: 26800,
    website: "https://www.amd.com",
    sector: "Semiconductors",
    industry: "Data Center CPUs, AI GPUs & Adaptive SoCs",
    founded: "1969",
    description: "Fabless semiconductor designer of EPYC server processors, Instinct AI accelerators, and Ryzen CPUs.",
  },
  JPM: {
    ceo: "Jamie Dimon",
    headquarters: "New York, New York, US",
    employees: 313000,
    website: "https://www.jpmorganchase.com",
    sector: "Financials",
    industry: "Diversified Money-Center Banking",
    founded: "1799",
    description: "Largest US commercial, investment, and wealth management banking institution by assets and market cap.",
  },
  "BRK.B": {
    ceo: "Warren Buffett",
    headquarters: "Omaha, Nebraska, US",
    employees: 396500,
    website: "https://www.berkshirehathaway.com",
    sector: "Financials",
    industry: "Insurance, Rail, Energy & Conglomerate",
    founded: "1839",
    description: "Diversified holding company spanning GEICO insurance, BNSF Railway, Berkshire Energy, and public equities.",
  },
  RIVN: {
    ceo: "RJ Scaringe",
    headquarters: "Irvine, California, US",
    employees: 16200,
    website: "https://rivian.com",
    sector: "Consumer Discretionary",
    industry: "Electric Vehicles & Fleet Software",
    founded: "2009",
    description: "Vertically integrated electric adventure vehicle and commercial delivery van manufacturer.",
  },
  SNAP: {
    ceo: "Evan Spiegel",
    headquarters: "Santa Monica, California, US",
    employees: 4950,
    website: "https://snap.com",
    sector: "Communication",
    industry: "Visual Messaging & AR Platforms",
    founded: "2011",
    description: "Camera and messaging platform driving augmented reality engagement and direct-response ad revenue.",
  },
  U: {
    ceo: "Matthew Bromberg",
    headquarters: "San Francisco, California, US",
    employees: 5300,
    website: "https://unity.com",
    sector: "Technology",
    industry: "Real-Time 3D Engine & Monetization",
    founded: "2004",
    description: "Cross-platform real-time 3D creation engine and mobile game monetization network.",
  },
  ROKU: {
    ceo: "Anthony Wood",
    headquarters: "San Jose, California, US",
    employees: 3250,
    website: "https://www.roku.com",
    sector: "Communication",
    industry: "Connected TV Operating Systems",
    founded: "2002",
    description: "Leading North American connected TV operating system monetizing streaming advertising and distribution.",
  },
  SE: {
    ceo: "Forrest Li",
    headquarters: "Singapore",
    employees: 56400,
    website: "https://www.sea.com",
    sector: "Consumer & Cloud",
    industry: "E-Commerce, Digital Finance & Gaming",
    founded: "2009",
    description: "Southeast Asia consumer internet leader operating Shopee, SeaMoney fintech, and Garena digital entertainment.",
  },
};

const QUARTERLY_SEEDS: Record<string, QuarterlyIncomePoint[]> = {
  RIVN: [
    { quarter: "Q4 '24", revenueM: 1085, netIncomeM: -1521, fcfM: -1190 },
    { quarter: "Q1 '25", revenueM: 1124, netIncomeM: -1445, fcfM: -1120 },
    { quarter: "Q2 '25", revenueM: 1158, netIncomeM: -1457, fcfM: -1040 },
    { quarter: "Q3 '25", revenueM: 1210, netIncomeM: -1100, fcfM: -820 },
    { quarter: "Q4 '25", revenueM: 1420, netIncomeM: -743, fcfM: -510 },
    { quarter: "Q1 '26", revenueM: 1590, netIncomeM: -490, fcfM: -280 },
    { quarter: "Q2 '26", revenueM: 1780, netIncomeM: -210, fcfM: -65 },
    { quarter: "Q3 '26", revenueM: 2040, netIncomeM: 142, fcfM: 118 },
  ],
  SNAP: [
    { quarter: "Q4 '24", revenueM: 1195, netIncomeM: -305, fcfM: -110 },
    { quarter: "Q1 '25", revenueM: 1212, netIncomeM: -288, fcfM: -92 },
    { quarter: "Q2 '25", revenueM: 1237, netIncomeM: -249, fcfM: -73 },
    { quarter: "Q3 '25", revenueM: 1373, netIncomeM: -153, fcfM: 42 },
    { quarter: "Q4 '25", revenueM: 1557, netIncomeM: -82, fcfM: 110 },
    { quarter: "Q1 '26", revenueM: 1412, netIncomeM: -64, fcfM: 88 },
    { quarter: "Q2 '26", revenueM: 1528, netIncomeM: -28, fcfM: 124 },
    { quarter: "Q3 '26", revenueM: 1685, netIncomeM: 96, fcfM: 198 },
  ],
  U: [
    { quarter: "Q4 '24", revenueM: 438, netIncomeM: -254, fcfM: -32 },
    { quarter: "Q1 '25", revenueM: 441, netIncomeM: -189, fcfM: 5 },
    { quarter: "Q2 '25", revenueM: 449, netIncomeM: -126, fcfM: 18 },
    { quarter: "Q3 '25", revenueM: 462, netIncomeM: -98, fcfM: 32 },
    { quarter: "Q4 '25", revenueM: 495, netIncomeM: -74, fcfM: 54 },
    { quarter: "Q1 '26", revenueM: 518, netIncomeM: -48, fcfM: 62 },
    { quarter: "Q2 '26", revenueM: 542, netIncomeM: -19, fcfM: 78 },
    { quarter: "Q3 '26", revenueM: 584, netIncomeM: 44, fcfM: 105 },
  ],
  ROKU: [
    { quarter: "Q4 '24", revenueM: 912, netIncomeM: -78, fcfM: 22 },
    { quarter: "Q1 '25", revenueM: 940, netIncomeM: -51, fcfM: 45 },
    { quarter: "Q2 '25", revenueM: 968, netIncomeM: -34, fcfM: 58 },
    { quarter: "Q3 '25", revenueM: 1062, netIncomeM: -19, fcfM: 74 },
    { quarter: "Q4 '25", revenueM: 1215, netIncomeM: -28, fcfM: 96 },
    { quarter: "Q1 '26", revenueM: 1094, netIncomeM: -14, fcfM: 82 },
    { quarter: "Q2 '26", revenueM: 1188, netIncomeM: -6, fcfM: 112 },
    { quarter: "Q3 '26", revenueM: 1296, netIncomeM: 68, fcfM: 148 },
  ],
  SE: [
    { quarter: "Q4 '24", revenueM: 3616, netIncomeM: 14, fcfM: 120 },
    { quarter: "Q1 '25", revenueM: 3734, netIncomeM: 8, fcfM: 140 },
    { quarter: "Q2 '25", revenueM: 3808, netIncomeM: -92, fcfM: 180 },
    { quarter: "Q3 '25", revenueM: 4120, netIncomeM: -64, fcfM: 240 },
    { quarter: "Q4 '25", revenueM: 4490, netIncomeM: -41, fcfM: 310 },
    { quarter: "Q1 '26", revenueM: 4680, netIncomeM: -29, fcfM: 360 },
    { quarter: "Q2 '26", revenueM: 4950, netIncomeM: -11, fcfM: 415 },
    { quarter: "Q3 '26", revenueM: 5340, netIncomeM: 286, fcfM: 540 },
  ],
};

const RULE40_PROFILES: Record<
  string,
  {
    revG: number[];
    fcfM: number[];
    baseRevM: number;
    baseFcfM: number;
    baseNiM: number;
    eps: number;
    pe: number;
    evEbitda: number;
    evSales: number;
    roe: number;
    roic: number;
    debtEq: number;
    currRatio: number;
    sharesM: number;
    annualShareDeltaPct: number; // negative = buyback shrink, positive = dilution
    divYieldPct: number;
  }
> = {
  AAPL: { revG: [7.8, 2.1, 4.9, 6.4, 7.0], fcfM: [28.2, 26.0, 27.9, 29.1, 30.1], baseRevM: 418400, baseFcfM: 125800, baseNiM: 124200, eps: 8.24, pe: 30.2, evEbitda: 23.4, evSales: 9.03, roe: 151.3, roic: 56.8, debtEq: 1.17, currRatio: 1.10, sharesM: 15080, annualShareDeltaPct: -2.8, divYieldPct: 0.46 },
  NVDA: { revG: [61.4, 125.9, 94.2, 48.6, 29.4], fcfM: [24.0, 44.3, 52.8, 56.1, 58.6], baseRevM: 161500, baseFcfM: 94700, baseNiM: 91400, eps: 3.73, pe: 41.3, evEbitda: 34.8, evSales: 23.15, roe: 99.1, roic: 78.4, debtEq: 0.10, currRatio: 4.49, sharesM: 24500, annualShareDeltaPct: -0.9, divYieldPct: 0.03 },
  MSFT: { revG: [18.0, 6.9, 15.7, 14.2, 12.8], fcfM: [32.9, 28.1, 30.2, 31.8, 32.6], baseRevM: 276400, baseFcfM: 90200, baseNiM: 98100, eps: 13.19, pe: 35.1, evEbitda: 22.8, evSales: 12.34, roe: 32.7, roic: 26.4, debtEq: 0.16, currRatio: 1.41, sharesM: 7435, annualShareDeltaPct: -0.7, divYieldPct: 0.72 },
  GOOGL: { revG: [9.8, 8.7, 13.9, 12.4, 11.4], fcfM: [21.2, 22.6, 24.8, 26.9, 27.8], baseRevM: 372800, baseFcfM: 103600, baseNiM: 109800, eps: 8.88, pe: 21.0, evEbitda: 14.8, evSales: 5.94, roe: 32.5, roic: 28.1, debtEq: 0.04, currRatio: 2.17, sharesM: 12360, annualShareDeltaPct: -2.1, divYieldPct: 0.44 },
  AMZN: { revG: [9.4, 11.8, 11.0, 12.1, 11.3], fcfM: [-2.4, 6.4, 9.8, 12.2, 13.4], baseRevM: 684200, baseFcfM: 92000, baseNiM: 79800, eps: 7.59, pe: 28.8, evEbitda: 15.4, evSales: 3.30, roe: 27.7, roic: 19.6, debtEq: 0.21, currRatio: 1.16, sharesM: 10510, annualShareDeltaPct: 0.5, divYieldPct: 0.0 },
  META: { revG: [-1.1, 15.7, 21.8, 18.4, 16.5], fcfM: [15.8, 31.9, 30.4, 28.1, 27.5], baseRevM: 184600, baseFcfM: 50700, baseNiM: 64200, eps: 24.88, pe: 24.6, evEbitda: 16.2, evSales: 8.34, roe: 34.1, roic: 27.2, debtEq: 0.18, currRatio: 2.58, sharesM: 2580, annualShareDeltaPct: -1.9, divYieldPct: 0.34 },
  AMD: { revG: [43.6, -3.9, 14.2, 21.6, 24.1], fcfM: [13.2, 11.4, 18.6, 26.4, 34.6], baseRevM: 32400, baseFcfM: 11200, baseNiM: 9150, eps: 5.65, pe: 25.2, evEbitda: 18.9, evSales: 6.94, roe: 15.1, roic: 14.2, debtEq: 0.03, currRatio: 2.64, sharesM: 1620, annualShareDeltaPct: -0.6, divYieldPct: 0.0 },
  JPM: { revG: [5.4, 22.8, 11.4, 8.9, 7.7], fcfM: [24.2, 26.8, 28.1, 28.4, 28.7], baseRevM: 176800, baseFcfM: 50800, baseNiM: 50800, eps: 17.95, pe: 13.3, evEbitda: 9.8, evSales: 3.28, roe: 14.4, roic: 11.2, debtEq: 1.19, currRatio: 1.11, sharesM: 2830, annualShareDeltaPct: -2.4, divYieldPct: 2.18 },
  "BRK.B": { revG: [9.4, 20.7, 6.2, 5.4, 4.9], fcfM: [10.4, 11.1, 10.9, 11.0, 11.1], baseRevM: 382400, baseFcfM: 42600, baseNiM: 47200, eps: 21.87, pe: 21.6, evEbitda: 13.8, evSales: 2.16, roe: 7.5, roic: 8.6, debtEq: 0.20, currRatio: 3.05, sharesM: 2158, annualShareDeltaPct: -1.6, divYieldPct: 0.0 },
  SE: { revG: [25.1, 4.9, 24.8, 21.4, 19.6], fcfM: [-8.2, 4.6, 6.8, 8.9, 10.1], baseRevM: 19460, baseFcfM: 1965, baseNiM: 286, eps: 0.49, pe: 42.1, evEbitda: 24.6, evSales: 2.86, roe: 9.2, roic: 8.4, debtEq: 0.48, currRatio: 1.82, sharesM: 570, annualShareDeltaPct: 1.1, divYieldPct: 0.0 },
  SNAP: { revG: [11.8, 0.1, 16.4, 14.8, 15.2], fcfM: [1.2, 0.8, 4.4, 8.2, 11.7], baseRevM: 6182, baseFcfM: 724, baseNiM: 96, eps: 0.06, pe: 54.0, evEbitda: 28.4, evSales: 3.68, roe: 4.1, roic: 5.2, debtEq: 1.42, currRatio: 3.64, sharesM: 1650, annualShareDeltaPct: 2.1, divYieldPct: 0.0 },
  RIVN: { revG: [167.0, 112.0, 14.5, 28.6, 36.4], fcfM: [-98.0, -76.0, -52.0, -21.4, 5.8], baseRevM: 6830, baseFcfM: 396, baseNiM: 142, eps: 0.14, pe: 48.2, evEbitda: 31.2, evSales: 2.94, roe: 3.6, roic: 4.1, debtEq: 0.74, currRatio: 3.21, sharesM: 1005, annualShareDeltaPct: 3.4, divYieldPct: 0.0 },
  ROKU: { revG: [13.1, 11.4, 16.8, 14.9, 16.2], fcfM: [-4.1, 5.1, 7.6, 9.8, 11.4], baseRevM: 4793, baseFcfM: 546, baseNiM: 68, eps: 0.46, pe: 44.6, evEbitda: 22.9, evSales: 2.42, roe: 3.1, roic: 4.4, debtEq: 0.14, currRatio: 2.68, sharesM: 146, annualShareDeltaPct: 1.6, divYieldPct: 0.0 },
  U: { revG: [25.2, 57.1, -12.4, 11.2, 16.8], fcfM: [-5.8, 8.2, 11.4, 14.8, 18.0], baseRevM: 2139, baseFcfM: 385, baseNiM: 44, eps: 0.11, pe: 39.4, evEbitda: 21.5, evSales: 5.78, roe: 2.8, roic: 3.9, debtEq: 0.68, currRatio: 2.15, sharesM: 402, annualShareDeltaPct: 2.4, divYieldPct: 0.0 },
};

const QUALITATIVE_SEEDS: Record<string, QualitativeScoreData> = {
  AAPL: { brandPower: 10, pricingPower: 9.5, competitiveMoat: 9.5, managementQuality: 9.0, switchingCosts: 9.5, notes: "Ecosystem lock-in & Services recurring cash flows." },
  NVDA: { brandPower: 9.0, pricingPower: 9.5, competitiveMoat: 9.8, managementQuality: 9.6, switchingCosts: 9.4, notes: "CUDA software moat + full-stack rack leadership." },
  MSFT: { brandPower: 9.2, pricingPower: 9.0, competitiveMoat: 9.6, managementQuality: 9.5, switchingCosts: 9.8, notes: "Mission-critical enterprise cloud and Office switching costs." },
  GOOGL: { brandPower: 9.4, pricingPower: 8.6, competitiveMoat: 9.2, managementQuality: 8.4, switchingCosts: 8.5, notes: "Search & YouTube network effects + custom TPU infrastructure." },
  AMZN: { brandPower: 9.3, pricingPower: 8.4, competitiveMoat: 9.3, managementQuality: 8.9, switchingCosts: 8.8, notes: "Prime logistics scale + AWS enterprise stickiness." },
  META: { brandPower: 8.5, pricingPower: 8.8, competitiveMoat: 9.1, managementQuality: 8.7, switchingCosts: 8.6, notes: "Unmatched social graph and AI-driven ad targeting." },
  AMD: { brandPower: 8.0, pricingPower: 7.8, competitiveMoat: 7.9, managementQuality: 9.2, switchingCosts: 7.6, notes: "Strong execution in EPYC & MI350X inference clusters." },
  JPM: { brandPower: 9.1, pricingPower: 8.2, competitiveMoat: 8.8, managementQuality: 9.5, switchingCosts: 8.4, notes: "Fortress balance sheet and institutional scale." },
  "BRK.B": { brandPower: 9.4, pricingPower: 8.5, competitiveMoat: 9.2, managementQuality: 9.6, switchingCosts: 8.0, notes: "Low-cost insurance float & disciplined capital allocation." },
};

const SEGMENT_SEEDS: Record<
  string,
  {
    segments: Array<[string, number, number]>; // [name, sharePct, yoyGrowthPct]
    geographies: Array<[string, number, number]>;
    products: Array<[string, number, number]>;
  }
> = {
  AAPL: {
    segments: [
      ["Products (Hardware)", 73.2, 4.6],
      ["Services & Ecosystem", 26.8, 13.8],
    ],
    geographies: [
      ["Americas", 43.1, 7.8],
      ["Europe", 25.8, 9.2],
      ["Greater China", 15.6, -4.4],
      ["Japan & Rest of APAC", 15.5, 10.6],
    ],
    products: [
      ["iPhone", 50.4, 4.1],
      ["Services (App Store, iCloud, Pay)", 26.8, 13.8],
      ["Wearables, Home & Accessories", 9.6, 5.2],
      ["Mac", 7.8, 8.4],
      ["iPad", 5.4, 3.1],
    ],
  },
  NVDA: {
    segments: [
      ["Data Center (AI Compute & Net)", 87.6, 34.2],
      ["Gaming & AI PC", 8.2, 12.4],
      ["Pro Visualization", 2.4, 18.6],
      ["Automotive & Robotics", 1.8, 28.4],
    ],
    geographies: [
      ["United States", 48.2, 38.4],
      ["Taiwan & APAC Partners", 21.4, 24.8],
      ["Singapore (Cloud Hubs)", 16.5, 29.2],
      ["Europe & Rest of World", 13.9, 26.1],
    ],
    products: [
      ["Blackwell / Hopper GPUs", 74.8, 36.1],
      ["InfiniBand & Spectrum-X Networking", 12.8, 25.4],
      ["GeForce RTX & Software", 8.2, 12.4],
      ["CUDA Enterprise & Omniverse", 4.2, 41.2],
    ],
  },
  MSFT: {
    segments: [
      ["Intelligent Cloud (Azure)", 43.8, 19.6],
      ["Productivity & Business Processes", 34.4, 11.4],
      ["More Personal Computing", 21.8, 4.2],
    ],
    geographies: [
      ["United States", 51.4, 13.8],
      ["EMEA", 27.6, 11.9],
      ["Asia-Pacific & Other", 21.0, 12.1],
    ],
    products: [
      ["Azure & Cloud Services", 36.2, 24.8],
      ["Microsoft 365 & Copilot", 27.8, 13.2],
      ["Windows & Devices", 12.4, 3.6],
      ["Gaming (Xbox / Activision)", 9.4, 7.8],
      ["LinkedIn & Dynamics", 14.2, 11.6],
    ],
  },
  GOOGL: {
    segments: [
      ["Google Services (Search/YouTube)", 84.2, 10.2],
      ["Google Cloud", 14.9, 31.4],
      ["Other Bets (Waymo)", 0.9, 44.0],
    ],
    geographies: [
      ["United States", 48.6, 12.4],
      ["EMEA", 29.2, 10.1],
      ["APAC", 16.4, 11.8],
      ["Other Americas", 5.8, 9.5],
    ],
    products: [
      ["Google Search & Other", 56.4, 10.6],
      ["YouTube Ads & Subscriptions", 14.2, 14.8],
      ["Google Cloud & Gemini AI", 14.9, 31.4],
      ["Google Network & Play", 14.5, 4.2],
    ],
  },
};

export function computeShareholdersYield(
  netBuybackYieldPct: number,
  dividendYieldPct: number
): number {
  return Number((netBuybackYieldPct + dividendYieldPct).toFixed(2));
}

function buildValueGeneration(
  sharesLatestM: number,
  annualDeltaPct: number,
  divYieldPct: number
): ValueGenerationSummary {
  const years = ["FY17", "FY18", "FY19", "FY20", "FY21", "FY22", "FY23", "FY24", "FY25", "FY26"];
  const rate = 1 + annualDeltaPct / 100;
  const history: ValueGenerationPoint[] = years.map((year, idx) => {
    const stepsBack = 9 - idx;
    const shares = Number((sharesLatestM / Math.pow(rate, stepsBack)).toFixed(1));
    const wave = Math.sin(idx * 0.8) * 0.25;
    const buybackY = Number((-annualDeltaPct + wave).toFixed(2));
    const divY = Number(Math.max(0, divYieldPct * (0.94 + idx * 0.008)).toFixed(2));
    return {
      year,
      sharesOutstandingM: shares,
      netBuybackYieldPct: buybackY,
      dividendYieldPct: divY,
      shareholdersYieldPct: computeShareholdersYield(buybackY, divY),
    };
  });

  const latest = history[history.length - 1];
  const fiveYrAgo = history[history.length - 6];
  const tenYrAgo = history[0];
  const shareChange5yPct = Number(
    (((latest.sharesOutstandingM - fiveYrAgo.sharesOutstandingM) / fiveYrAgo.sharesOutstandingM) * 100).toFixed(1)
  );
  const shareChange10yPct = Number(
    (((latest.sharesOutstandingM - tenYrAgo.sharesOutstandingM) / tenYrAgo.sharesOutstandingM) * 100).toFixed(1)
  );
  const status: ValueGenerationSummary["status"] =
    shareChange5yPct <= -3 ? "Cannibal (Buybacks)" : shareChange5yPct >= 3 ? "Dilutive" : "Balanced";

  return {
    latestSharesM: latest.sharesOutstandingM,
    shareChange5yPct,
    shareChange10yPct,
    netBuybackYieldPct: latest.netBuybackYieldPct,
    dividendYieldPct: latest.dividendYieldPct,
    shareholdersYieldPct: latest.shareholdersYieldPct,
    status,
    history,
  };
}

function buildKpiSegments(ticker: string, baseRevM: number, sector: string): KpiSegmentsPayload {
  const years = ["FY22", "FY23", "FY24", "FY25", "FY26"];
  const seed = SEGMENT_SEEDS[ticker] ?? {
    segments: [
      [`Core ${sector}`, 64.0, 11.4],
      ["Recurring Platform & Services", 24.5, 16.8],
      ["Enterprise & Licensing", 11.5, 8.2],
    ],
    geographies: [
      ["North America", 54.0, 11.2],
      ["Europe", 25.5, 9.6],
      ["Asia-Pacific", 14.5, 13.4],
      ["Rest of World", 6.0, 8.8],
    ],
    products: [
      ["Flagship Line", 52.0, 10.8],
      ["Cloud / Digital Add-ons", 29.0, 18.2],
      ["Support & Maintenance", 19.0, 7.4],
    ],
  };

  const toSlices = (arr: Array<[string, number, number]>): KpiBreakdownSlice[] =>
    arr.map(([name, sharePct, yoyGrowthPct]) => {
      const revM = Math.round((baseRevM * sharePct) / 100);
      const g = 1 + yoyGrowthPct / 100;
      const history = years.map((_, idx) =>
        Math.round(revM / Math.pow(Math.max(g, 0.75), 4 - idx))
      );
      return { name, revenueM: revM, sharePct, yoyGrowthPct, history };
    });

  return {
    years,
    segments: toSlices(seed.segments),
    geographies: toSlices(seed.geographies),
    products: toSlices(seed.products),
    source: "Local SQLite Seed",
  };
}

export function parseKpiImport(rawText: string, fileName: string): KpiSegmentsPayload | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  if (fileName.toLowerCase().endsWith(".json") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as Partial<KpiSegmentsPayload>;
      if (Array.isArray(parsed.segments) && parsed.segments.length > 0) {
        return {
          years: parsed.years ?? ["FY22", "FY23", "FY24", "FY25", "FY26"],
          segments: parsed.segments,
          geographies: parsed.geographies ?? parsed.segments,
          products: parsed.products ?? parsed.segments,
          source: `Imported ${fileName}`,
        };
      }
    } catch {
      return null;
    }
  }

  // CSV format: category,name,revenue_m,yoy_growth_pct
  const lines = trimmed.split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return null;
  const buckets: Record<"segment" | "geography" | "product", Array<{ name: string; rev: number; growth: number }>> = {
    segment: [],
    geography: [],
    product: [],
  };

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",").map((c) => c.trim());
    if (cols.length < 3) continue;
    const catRaw = cols[0].toLowerCase();
    const cat: "segment" | "geography" | "product" = catRaw.includes("geo")
      ? "geography"
      : catRaw.includes("prod")
      ? "product"
      : "segment";
    const name = cols[1] || `Line ${i}`;
    const rev = Number(cols[2]) || 0;
    const growth = Number(cols[3] ?? 8) || 0;
    if (rev > 0) buckets[cat].push({ name, rev, growth });
  }

  const normalize = (arr: Array<{ name: string; rev: number; growth: number }>): KpiBreakdownSlice[] => {
    const total = arr.reduce((s, x) => s + x.rev, 0) || 1;
    return arr.map((x) => {
      const g = 1 + x.growth / 100;
      return {
        name: x.name,
        revenueM: Math.round(x.rev),
        sharePct: Number(((x.rev / total) * 100).toFixed(1)),
        yoyGrowthPct: Number(x.growth.toFixed(1)),
        history: [4, 3, 2, 1, 0].map((back) => Math.round(x.rev / Math.pow(Math.max(g, 0.75), back))),
      };
    });
  };

  const segs = normalize(buckets.segment);
  if (segs.length === 0) return null;
  return {
    years: ["FY22", "FY23", "FY24", "FY25", "FY26"],
    segments: segs,
    geographies: buckets.geography.length > 0 ? normalize(buckets.geography) : segs,
    products: buckets.product.length > 0 ? normalize(buckets.product) : segs,
    source: `Imported ${fileName}`,
  };
}

export function averageQualitativeScore(q: QualitativeScoreData): number {
  return Number(
    (
      (q.brandPower +
        q.pricingPower +
        q.competitiveMoat +
        q.managementQuality +
        q.switchingCosts) /
      5
    ).toFixed(1)
  );
}

function buildQualitativePeers(ticker: string): QualitativePeerComparison[] {
  const peerKeys = Object.keys(QUALITATIVE_SEEDS)
    .filter((k) => k !== ticker)
    .slice(0, 3);
  return peerKeys.map((tk) => {
    const inst = resolveInstrument(tk);
    const scores = QUALITATIVE_SEEDS[tk];
    return {
      symbol: inst.symbol,
      ticker: inst.ticker,
      name: inst.name,
      scores,
      averageScore: averageQualitativeScore(scores),
    };
  });
}

function computeBreakeven(symbol: string): BreakevenProfile {
  const inst = resolveInstrument(symbol);
  const seeded = QUARTERLY_SEEDS[inst.ticker];

  let quarters: QuarterlyIncomePoint[];
  if (seeded) {
    quarters = seeded;
  } else {
    const val = computeLocalValuation(inst.symbol);
    const revBase = (RULE40_PROFILES[inst.ticker]?.baseRevM ?? 24000) / 4;
    const niBase = (RULE40_PROFILES[inst.ticker]?.baseNiM ?? 4200) / 4;
    const fcfBase = (RULE40_PROFILES[inst.ticker]?.baseFcfM ?? 4600) / 4;
    const qLabels = ["Q4 '24", "Q1 '25", "Q2 '25", "Q3 '25", "Q4 '25", "Q1 '26", "Q2 '26", "Q3 '26"];
    quarters = qLabels.map((quarter, i) => {
      const scale = 0.84 + i * 0.025;
      const niSign = val.isEquity ? 1 : 0;
      return {
        quarter,
        revenueM: Math.round(revBase * scale),
        netIncomeM: Math.round(niBase * scale * niSign),
        fcfM: Math.round(fcfBase * scale * niSign),
      };
    });
  }

  const latest = quarters[quarters.length - 1];
  let consecutiveLossQuarters = 0;
  let priorLossSumM = 0;
  for (let i = quarters.length - 2; i >= 0; i--) {
    if (quarters[i].netIncomeM < 0) {
      consecutiveLossQuarters++;
      priorLossSumM += quarters[i].netIncomeM;
    } else {
      break;
    }
  }

  const isBreakeven =
    inst.isEquity && latest.netIncomeM > 0 && consecutiveLossQuarters >= 5;

  return {
    symbol: inst.symbol,
    ticker: inst.ticker,
    name: inst.name,
    sector: inst.sector,
    country: inst.country || "US",
    marketCapB: inst.marketCapB ?? 25,
    isBreakeven,
    consecutiveLossQuarters,
    breakevenQuarter: isBreakeven ? latest.quarter : null,
    latestNetIncomeM: latest.netIncomeM,
    priorLossSumM,
    quarters,
  };
}

export function getBreakevenProfile(symbol: string): BreakevenProfile {
  return computeBreakeven(symbol);
}

export function getAllBreakevenCandidates(): BreakevenProfile[] {
  return ALL_INSTRUMENTS.filter((i) => i.isEquity)
    .map((i) => computeBreakeven(i.symbol))
    .filter((b) => b.isBreakeven)
    .sort((a, b) => b.marketCapB - a.marketCapB);
}

const FUNDAMENTALS_CACHE = new Map<string, FundamentalsDetailResult>();

export function computeFundamentalsDetail(symbol: string): FundamentalsDetailResult {
  const key = symbol.toUpperCase();
  if (FUNDAMENTALS_CACHE.has(key)) return FUNDAMENTALS_CACHE.get(key)!;

  const inst = resolveInstrument(key);
  const prof = RULE40_PROFILES[inst.ticker] ?? {
    revG: [8.4, 9.2, 10.1, 11.4, 12.2],
    fcfM: [16.5, 17.8, 18.9, 19.6, 20.4],
    baseRevM: 28400,
    baseFcfM: 5800,
    baseNiM: 5120,
    eps: 4.85,
    pe: 22.4,
    evEbitda: 15.1,
    evSales: 4.12,
    roe: 18.6,
    roic: 15.4,
    debtEq: 0.42,
    currRatio: 1.85,
    sharesM: 650,
    annualShareDeltaPct: -1.1,
    divYieldPct: 1.1,
  };

  const profileSeed = COMPANY_PROFILES[inst.ticker] ?? {
    ceo: "Executive Management",
    headquarters: `${inst.country || "US"} Global HQ`,
    employees: 14500,
    website: `https://www.tradingview.com/symbols/${inst.exchange}-${inst.ticker}/`,
    sector: inst.sector,
    industry: `${inst.sector} Leaders`,
    founded: "1996",
    description: `${inst.name} operates across global ${inst.sector.toLowerCase()} markets.`,
  };

  const profile: CompanyProfile = {
    symbol: inst.symbol,
    companyName: inst.name,
    ...profileSeed,
  };

  const years = ["FY22", "FY23", "FY24", "FY25", "FY26"];
  const ruleOf40Annual: RuleOf40Period[] = years.map((period, i) => ({
    period,
    revenueGrowthPct: Number(prof.revG[i].toFixed(1)),
    fcfMarginPct: Number(prof.fcfM[i].toFixed(1)),
    score: Number((prof.revG[i] + prof.fcfM[i]).toFixed(1)),
  }));

  const qLabels = ["Q4 '24", "Q1 '25", "Q2 '25", "Q3 '25", "Q4 '25", "Q1 '26", "Q2 '26", "Q3 '26"];
  const lastRevG = prof.revG[4];
  const lastFcfM = prof.fcfM[4];
  const ruleOf40Quarterly: RuleOf40Period[] = qLabels.map((period, idx) => {
    const wave = Math.sin(idx * 0.9) * 2.1;
    const trend = (idx - 4) * 0.7;
    const rg = Number((lastRevG + trend + wave).toFixed(1));
    const fm = Number((lastFcfM + trend * 0.45 - wave * 0.4).toFixed(1));
    return {
      period,
      revenueGrowthPct: rg,
      fcfMarginPct: fm,
      score: Number((rg + fm).toFixed(1)),
    };
  });

  const latestRuleOf40 = ruleOf40Annual[ruleOf40Annual.length - 1].score;
  const fcfYield = Number((((prof.baseFcfM / Math.max((inst.marketCapB ?? 100) * 1000, 1)) * 100)).toFixed(2));
  const netMargin = Number(((prof.baseNiM / Math.max(prof.baseRevM, 1)) * 100).toFixed(1));
  const opMargin = Number((netMargin * 1.21).toFixed(1));
  const grossMargin = Number(Math.min(82, Math.max(24, opMargin * 1.55 + 14)).toFixed(1));
  const psRatio = Number(((inst.marketCapB ?? 100) * 1000 / Math.max(prof.baseRevM, 1)).toFixed(2));
  const pfcfRatio = Number(((inst.marketCapB ?? 100) * 1000 / Math.max(prof.baseFcfM, 1)).toFixed(1));
  const valueGeneration = buildValueGeneration(prof.sharesM, prof.annualShareDeltaPct, prof.divYieldPct);

  const ratios: FinancialRatioItem[] = [
    { id: "pe", category: "Valuation", name: "Price / Earnings (P/E TTM)", valueDisplay: `${prof.pe.toFixed(1)}x`, benchmark: "< 25.0x", status: prof.pe < 25 ? "Strong" : prof.pe < 36 ? "Neutral" : "Watch" },
    { id: "ev_sales", category: "Valuation", name: "Enterprise Value / Sales (EV/Sales)", valueDisplay: `${prof.evSales.toFixed(2)}x`, benchmark: "< 6.5x", status: prof.evSales < 6.5 ? "Strong" : prof.evSales < 12 ? "Neutral" : "Watch" },
    { id: "ev_ebitda", category: "Valuation", name: "EV / EBITDA", valueDisplay: `${prof.evEbitda.toFixed(1)}x`, benchmark: "< 18.0x", status: prof.evEbitda < 18 ? "Strong" : prof.evEbitda < 26 ? "Neutral" : "Watch" },
    { id: "p_fcf", category: "Valuation", name: "Price / Free Cash Flow", valueDisplay: `${pfcfRatio.toFixed(1)}x`, benchmark: "< 24.0x", status: pfcfRatio < 24 ? "Strong" : pfcfRatio < 35 ? "Neutral" : "Watch" },
    { id: "p_s", category: "Valuation", name: "Price / Sales (P/S)", valueDisplay: `${psRatio.toFixed(2)}x`, benchmark: "< 6.0x", status: psRatio < 6 ? "Strong" : "Neutral" },
    { id: "fcf_yield", category: "Valuation", name: "Free Cash Flow Yield", valueDisplay: `${fcfYield.toFixed(2)}%`, benchmark: "> 3.5%", status: fcfYield >= 3.5 ? "Strong" : "Neutral" },
    { id: "sh_yield", category: "Valuation", name: "Shareholders Yield (Buyback + Div)", valueDisplay: `${valueGeneration.shareholdersYieldPct.toFixed(2)}%`, benchmark: "> 2.0%", status: valueGeneration.shareholdersYieldPct >= 2 ? "Strong" : valueGeneration.shareholdersYieldPct >= 0 ? "Neutral" : "Watch" },
    { id: "gross_margin", category: "Profitability", name: "Gross Margin", valueDisplay: `${grossMargin.toFixed(1)}%`, benchmark: "> 45.0%", status: grossMargin >= 45 ? "Strong" : "Neutral" },
    { id: "op_margin", category: "Profitability", name: "Operating Margin", valueDisplay: `${opMargin.toFixed(1)}%`, benchmark: "> 20.0%", status: opMargin >= 20 ? "Strong" : opMargin >= 10 ? "Neutral" : "Watch" },
    { id: "net_margin", category: "Profitability", name: "Net Profit Margin", valueDisplay: `${netMargin.toFixed(1)}%`, benchmark: "> 15.0%", status: netMargin >= 15 ? "Strong" : netMargin > 0 ? "Neutral" : "Watch" },
    { id: "fcf_margin", category: "Profitability", name: "Free Cash Flow Margin", valueDisplay: `${lastFcfM.toFixed(1)}%`, benchmark: "> 20.0%", status: lastFcfM >= 20 ? "Strong" : lastFcfM >= 10 ? "Neutral" : "Watch" },
    { id: "roe", category: "Profitability", name: "Return on Equity (ROE)", valueDisplay: `${prof.roe.toFixed(1)}%`, benchmark: "> 15.0%", status: prof.roe >= 15 ? "Strong" : "Neutral" },
    { id: "roic", category: "Profitability", name: "Return on Invested Capital (ROIC)", valueDisplay: `${prof.roic.toFixed(1)}%`, benchmark: "> 12.0%", status: prof.roic >= 12 ? "Strong" : "Neutral" },
    { id: "current_ratio", category: "Liquidity", name: "Current Ratio", valueDisplay: `${prof.currRatio.toFixed(2)}x`, benchmark: "> 1.50x", status: prof.currRatio >= 1.5 ? "Strong" : prof.currRatio >= 1.0 ? "Neutral" : "Watch" },
    { id: "quick_ratio", category: "Liquidity", name: "Quick Ratio", valueDisplay: `${Math.max(0.7, prof.currRatio - 0.24).toFixed(2)}x`, benchmark: "> 1.00x", status: prof.currRatio - 0.24 >= 1.0 ? "Strong" : "Neutral" },
    { id: "debt_equity", category: "Leverage", name: "Debt / Equity", valueDisplay: `${prof.debtEq.toFixed(2)}x`, benchmark: "< 0.80x", status: prof.debtEq <= 0.8 ? "Strong" : prof.debtEq <= 1.3 ? "Neutral" : "Watch" },
    { id: "rule_of_40", category: "Profitability", name: "Rule of 40 Composite", valueDisplay: `${latestRuleOf40.toFixed(1)}%`, benchmark: ">= 40.0%", status: latestRuleOf40 >= 40 ? "Strong" : latestRuleOf40 >= 25 ? "Neutral" : "Watch" },
  ];

  const buildMetric = (
    id: string,
    name: string,
    unit: "$M" | "$/sh" | "%",
    latest: number,
    cagr1y: number,
    cagr5y: number,
    cagr10y: number
  ): RawFinancialMetric => {
    const rate = 1 + cagr5y / 100;
    const history = ["FY22", "FY23", "FY24", "FY25", "FY26"].map((year, idx) => {
      const stepsBack = 4 - idx;
      const val = latest / Math.pow(Math.max(rate, 0.7), stepsBack);
      return {
        year,
        value: unit === "$M" ? Math.round(val) : Number(val.toFixed(2)),
      };
    });
    return {
      id,
      name,
      unit,
      latestValue: unit === "$M" ? Math.round(latest) : Number(latest.toFixed(2)),
      cagr1yPct: Number(cagr1y.toFixed(1)),
      cagr5yPct: Number(cagr5y.toFixed(1)),
      cagr10yPct: Number(cagr10y.toFixed(1)),
      history,
    };
  };

  const avg5yRevG = prof.revG.reduce((s, v) => s + v, 0) / prof.revG.length;
  const rawMetrics: RawFinancialMetric[] = [
    buildMetric("revenue", "Total Revenue", "$M", prof.baseRevM, lastRevG, avg5yRevG, avg5yRevG * 0.88),
    buildMetric("gross_profit", "Gross Profit", "$M", prof.baseRevM * (grossMargin / 100), lastRevG + 1.1, avg5yRevG + 0.9, avg5yRevG * 0.92),
    buildMetric("op_income", "Operating Income (EBIT)", "$M", prof.baseRevM * (opMargin / 100), lastRevG + 2.4, avg5yRevG + 1.8, avg5yRevG * 0.95),
    buildMetric("net_income", "Net Income", "$M", prof.baseNiM, lastRevG + 3.2, avg5yRevG + 2.5, avg5yRevG * 1.02),
    buildMetric("fcf", "Free Cash Flow", "$M", prof.baseFcfM, lastRevG + 2.8, avg5yRevG + 2.1, avg5yRevG * 0.96),
    buildMetric("eps", "Diluted EPS", "$/sh", prof.eps, lastRevG + 4.1, avg5yRevG + 3.4, avg5yRevG * 1.1),
  ];

  const defaultQualitative: QualitativeScoreData = QUALITATIVE_SEEDS[inst.ticker] ?? {
    brandPower: 7.5,
    pricingPower: 7.2,
    competitiveMoat: 7.4,
    managementQuality: 7.8,
    switchingCosts: 7.0,
    notes: "Edit scores below — automatically saved to local SQLite.",
  };

  const result: FundamentalsDetailResult = {
    symbol: inst.symbol,
    profile,
    ruleOf40Annual,
    ruleOf40Quarterly,
    latestRuleOf40,
    ratios,
    rawMetrics,
    valueGeneration,
    kpiSegments: buildKpiSegments(inst.ticker, prof.baseRevM, inst.sector),
    defaultQualitative,
    qualitativePeers: buildQualitativePeers(inst.ticker),
    breakeven: computeBreakeven(inst.symbol),
  };

  FUNDAMENTALS_CACHE.set(key, result);
  return result;
}
