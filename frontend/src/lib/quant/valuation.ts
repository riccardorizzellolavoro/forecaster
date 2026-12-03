/**
 * Local Deterministic Valuation & Accounting Quality Engine (TypeScript — Zero Cloud Dependencies).
 * Computes 2-Stage DCF, Economic Value Added (EVA), Peter Lynch Fair Value,
 * Piotroski F-Score (0–9), Altman Z-Score, and Beneish M-Score locally.
 */

import { resolveInstrument } from "../markets";
import type { ValuationOverride } from "../db";

export interface FormulaStep {
  label: string;
  expression: string;
  value: string;
}

export interface ValuationModelResult {
  id: "dcf" | "eva" | "peter_lynch" | "ev_sales";
  name: string;
  fairValue: number;
  upsidePct: number;
  enabled: boolean;
  summary: string;
  steps: FormulaStep[];
}

export interface EvSalesBandPoint {
  year: string;
  multiple: number;
  revenueM: number;
  impliedLowPrice: number;
  impliedMidPrice: number;
  impliedHighPrice: number;
  actualPrice: number;
}

export interface EvSalesBandSummary {
  currentEvSales: number;
  hist5yAvgEvSales: number;
  hist5yLowEvSales: number;
  hist5yHighEvSales: number;
  targetEvSales: number;
  series: EvSalesBandPoint[];
}

export interface PiotroskiCriterion {
  code: string;
  label: string;
  passed: boolean;
  currentValue: string;
  priorValue: string;
}

export interface LocalValuationResult {
  symbol: string;
  name: string;
  isEquity: boolean;
  currentPrice: number;
  compositeFairValue: number | null;
  mispricingPct: number | null;
  verdict: "Undervalued" | "Fairly Valued" | "Overvalued" | "Non-Equity";
  activeModelIds: string[];
  waccPct: number;
  fcfGrowth5yPct: number;
  terminalGrowthPct: number;
  evSalesBand: EvSalesBandSummary | null;
  models: ValuationModelResult[];
  piotroski: { score: number; maxScore: number; verdict: string; criteria: PiotroskiCriterion[] } | null;
  altman: { zScore: number; zone: "Safe Zone" | "Grey Zone" | "Distress Zone" } | null;
  beneish: { mScore: number; riskFlag: "Clean" | "Elevated Risk" } | null;
}

interface FinancialSnapshot {
  price: number;
  wacc: number;
  terminalGrowth: number;
  taxRate: number;
  fcfGrowth5y: number;
  epsGrowth5yPct: number;
  dividendYieldPct: number;
  current: {
    revenue: number;
    grossProfit: number;
    operatingIncome: number;
    netIncome: number;
    operatingCashFlow: number;
    freeCashFlow: number;
    totalAssets: number;
    currentAssets: number;
    cash: number;
    receivables: number;
    ppeNet: number;
    totalLiabilities: number;
    currentLiabilities: number;
    longTermDebt: number;
    totalDebt: number;
    equity: number;
    retainedEarnings: number;
    sga: number;
    depreciation: number;
    shares: number;
    eps: number;
  };
  prior: {
    revenue: number;
    grossProfit: number;
    netIncome: number;
    operatingCashFlow: number;
    totalAssets: number;
    currentAssets: number;
    receivables: number;
    ppeNet: number;
    currentLiabilities: number;
    longTermDebt: number;
    sga: number;
    depreciation: number;
    shares: number;
  };
}

const EQUITY_SEED: Record<string, FinancialSnapshot> = {
  AAPL: {
    price: 248.5,
    wacc: 0.078,
    terminalGrowth: 0.034,
    taxRate: 0.162,
    fcfGrowth5y: 0.145,
    epsGrowth5yPct: 21.5,
    dividendYieldPct: 0.46,
    current: {
      revenue: 418400, grossProfit: 196230, operatingIncome: 146400, netIncome: 124200,
      operatingCashFlow: 138600, freeCashFlow: 125800, totalAssets: 374200, currentAssets: 158400,
      cash: 67400, receivables: 61800, ppeNet: 48900, totalLiabilities: 292100,
      currentLiabilities: 144200, longTermDebt: 84500, totalDebt: 96200, equity: 82100,
      retainedEarnings: 18400, sga: 26100, depreciation: 12300, shares: 15080, eps: 8.24,
    },
    prior: {
      revenue: 391035, grossProfit: 180683, netIncome: 101956, operatingCashFlow: 118254,
      totalAssets: 364980, currentAssets: 152987, receivables: 60932, ppeNet: 45680,
      currentLiabilities: 140400, longTermDebt: 89800, sga: 26097, depreciation: 11445, shares: 15480,
    },
  },
  NVDA: {
    price: 154.2,
    wacc: 0.092,
    terminalGrowth: 0.04,
    taxRate: 0.145,
    fcfGrowth5y: 0.285,
    epsGrowth5yPct: 33.5,
    dividendYieldPct: 0.03,
    current: {
      revenue: 161500, grossProfit: 119350, operatingIncome: 104800, netIncome: 91400,
      operatingCashFlow: 99600, freeCashFlow: 94700, totalAssets: 126400, currentAssets: 94800,
      cash: 48600, receivables: 18900, ppeNet: 7400, totalLiabilities: 34200,
      currentLiabilities: 21100, longTermDebt: 8500, totalDebt: 9400, equity: 92200,
      retainedEarnings: 74800, sga: 3950, depreciation: 3100, shares: 24500, eps: 3.73,
    },
    prior: {
      revenue: 124800, grossProfit: 91600, netIncome: 66400, operatingCashFlow: 69800,
      totalAssets: 96200, currentAssets: 71500, receivables: 15400, ppeNet: 5600,
      currentLiabilities: 18600, longTermDebt: 9200, sga: 3420, depreciation: 2450, shares: 24620,
    },
  },
  MSFT: {
    price: 462.8,
    wacc: 0.082,
    terminalGrowth: 0.036,
    taxRate: 0.182,
    fcfGrowth5y: 0.175,
    epsGrowth5yPct: 20.5,
    dividendYieldPct: 0.72,
    current: {
      revenue: 276400, grossProfit: 191300, operatingIncome: 124400, netIncome: 98100,
      operatingCashFlow: 134800, freeCashFlow: 90200, totalAssets: 548200, currentAssets: 176500,
      cash: 78400, receivables: 58200, ppeNet: 168400, totalLiabilities: 248600,
      currentLiabilities: 124900, longTermDebt: 42900, totalDebt: 49100, equity: 299600,
      retainedEarnings: 196400, sga: 33400, depreciation: 25400, shares: 7435, eps: 13.19,
    },
    prior: {
      revenue: 245122, grossProfit: 168642, netIncome: 88136, operatingCashFlow: 118548,
      totalAssets: 512163, currentAssets: 159734, receivables: 56924, ppeNet: 135591,
      currentLiabilities: 125286, longTermDebt: 44937, sga: 32060, depreciation: 22287, shares: 7465,
    },
  },
  "BRK.B": {
    price: 472.4,
    wacc: 0.08,
    terminalGrowth: 0.03,
    taxRate: 0.21,
    fcfGrowth5y: 0.11,
    epsGrowth5yPct: 14.5,
    dividendYieldPct: 0,
    current: {
      revenue: 382400, grossProfit: 128600, operatingIncome: 58400, netIncome: 47200,
      operatingCashFlow: 56800, freeCashFlow: 42600, totalAssets: 1148000, currentAssets: 342000,
      cash: 318000, receivables: 46200, ppeNet: 218000, totalLiabilities: 518000,
      currentLiabilities: 112000, longTermDebt: 118000, totalDebt: 126000, equity: 630000,
      retainedEarnings: 598000, sga: 22400, depreciation: 13200, shares: 2158, eps: 21.87,
    },
    prior: {
      revenue: 364482, grossProfit: 118200, netIncome: 41600, operatingCashFlow: 49200,
      totalAssets: 1069978, currentAssets: 286000, receivables: 44800, ppeNet: 210400,
      currentLiabilities: 108400, longTermDebt: 122800, sga: 21900, depreciation: 12800, shares: 2180,
    },
  },
  GOOGL: {
    price: 186.9,
    wacc: 0.084,
    terminalGrowth: 0.036,
    taxRate: 0.165,
    fcfGrowth5y: 0.185,
    epsGrowth5yPct: 21.8,
    dividendYieldPct: 0.44,
    current: {
      revenue: 372800, grossProfit: 218600, operatingIncome: 131200, netIncome: 109800,
      operatingCashFlow: 152400, freeCashFlow: 103600, totalAssets: 456200, currentAssets: 182400,
      cash: 108600, receivables: 51400, ppeNet: 164800, totalLiabilities: 118400,
      currentLiabilities: 84200, longTermDebt: 12400, totalDebt: 13800, equity: 337800,
      retainedEarnings: 266500, sga: 42100, depreciation: 19100, shares: 12360, eps: 8.88,
    },
    prior: {
      revenue: 334500, grossProfit: 193300, netIncome: 89600, operatingCashFlow: 124200,
      totalAssets: 424600, currentAssets: 168900, receivables: 49200, ppeNet: 142300,
      currentLiabilities: 83100, longTermDebt: 13200, sga: 40900, depreciation: 16200, shares: 12580,
    },
  },
  AMZN: {
    price: 218.4,
    wacc: 0.088,
    terminalGrowth: 0.038,
    taxRate: 0.175,
    fcfGrowth5y: 0.245,
    epsGrowth5yPct: 28.4,
    dividendYieldPct: 0,
    current: {
      revenue: 684200, grossProfit: 342100, operatingIncome: 94400, netIncome: 79800,
      operatingCashFlow: 156500, freeCashFlow: 92000, totalAssets: 612400, currentAssets: 198200,
      cash: 96400, receivables: 56800, ppeNet: 258400, totalLiabilities: 324800,
      currentLiabilities: 171200, longTermDebt: 54200, totalDebt: 61800, equity: 287600,
      retainedEarnings: 182400, sga: 52600, depreciation: 56400, shares: 10510, eps: 7.59,
    },
    prior: {
      revenue: 614800, grossProfit: 296200, netIncome: 49200, operatingCashFlow: 116400,
      totalAssets: 572100, currentAssets: 176800, receivables: 53200, ppeNet: 226100,
      currentLiabilities: 168400, longTermDebt: 58300, sga: 50800, depreciation: 51200, shares: 10560,
    },
  },
  AMD: {
    price: 142.6,
    wacc: 0.095,
    terminalGrowth: 0.038,
    taxRate: 0.14,
    fcfGrowth5y: 0.255,
    epsGrowth5yPct: 29.0,
    dividendYieldPct: 0,
    current: {
      revenue: 32400, grossProfit: 17660, operatingIncome: 10640, netIncome: 9150,
      operatingCashFlow: 12120, freeCashFlow: 11200, totalAssets: 74800, currentAssets: 21400,
      cash: 8400, receivables: 6200, ppeNet: 2450, totalLiabilities: 14200,
      currentLiabilities: 8100, longTermDebt: 1720, totalDebt: 2100, equity: 60600,
      retainedEarnings: 12800, sga: 2780, depreciation: 2780, shares: 1620, eps: 5.65,
    },
    prior: {
      revenue: 26100, grossProfit: 13572, netIncome: 5240, operatingCashFlow: 7820,
      totalAssets: 69200, currentAssets: 18200, receivables: 5540, ppeNet: 2180,
      currentLiabilities: 7950, longTermDebt: 2180, sga: 2540, depreciation: 2490, shares: 1635,
    },
  },
  JPM: {
    price: 238.1,
    wacc: 0.095,
    terminalGrowth: 0.025,
    taxRate: 0.21,
    fcfGrowth5y: 0.075,
    epsGrowth5yPct: 10.2,
    dividendYieldPct: 2.18,
    current: {
      revenue: 176800, grossProfit: 98600, operatingIncome: 62400, netIncome: 50800,
      operatingCashFlow: 55200, freeCashFlow: 50800, totalAssets: 4120000, currentAssets: 1240000,
      cash: 512000, receivables: 124000, ppeNet: 32400, totalLiabilities: 3768000,
      currentLiabilities: 1120000, longTermDebt: 398000, totalDebt: 418000, equity: 352000,
      retainedEarnings: 344000, sga: 27200, depreciation: 5400, shares: 2830, eps: 17.95,
    },
    prior: {
      revenue: 164200, grossProfit: 89400, netIncome: 52100, operatingCashFlow: 58400,
      totalAssets: 3998000, currentAssets: 1180000, receivables: 119000, ppeNet: 30800,
      currentLiabilities: 1054000, longTermDebt: 394000, sga: 26100, depreciation: 5100, shares: 2890,
    },
  },
  META: {
    price: 612.3,
    wacc: 0.095,
    terminalGrowth: 0.032,
    taxRate: 0.16,
    fcfGrowth5y: 0.145,
    epsGrowth5yPct: 16.0,
    dividendYieldPct: 0.34,
    current: {
      revenue: 184600, grossProfit: 148400, operatingIncome: 76800, netIncome: 64200,
      operatingCashFlow: 95200, freeCashFlow: 50700, totalAssets: 274800, currentAssets: 98400,
      cash: 74200, receivables: 18400, ppeNet: 124600, totalLiabilities: 86400,
      currentLiabilities: 38200, longTermDebt: 31400, totalDebt: 33200, equity: 188400,
      retainedEarnings: 124800, sga: 23400, depreciation: 16400, shares: 2580, eps: 24.88,
    },
    prior: {
      revenue: 158400, grossProfit: 128300, netIncome: 56800, operatingCashFlow: 84600,
      totalAssets: 248600, currentAssets: 92100, receivables: 16900, ppeNet: 106400,
      currentLiabilities: 34800, longTermDebt: 29100, sga: 22100, depreciation: 14200, shares: 2570,
    },
  },
};

function buildGenericEquitySnapshot(ticker: string): FinancialSnapshot {
  let hash = 0;
  for (let i = 0; i < ticker.length; i++) {
    hash = (hash * 31 + ticker.charCodeAt(i)) >>> 0;
  }
  const price = 40 + (hash % 180);
  const eps = Number((price / (16 + (hash % 10))).toFixed(2));
  const shares = 500 + (hash % 1500);
  const netIncome = eps * shares;
  const fcf = netIncome * 1.06;
  const revenue = netIncome * 5.2;
  return {
    price,
    wacc: 0.088,
    terminalGrowth: 0.03,
    taxRate: 0.2,
    fcfGrowth5y: 0.125,
    epsGrowth5yPct: 16.5,
    dividendYieldPct: 1.2,
    current: {
      revenue, grossProfit: revenue * 0.48, operatingIncome: netIncome * 1.26, netIncome,
      operatingCashFlow: fcf * 1.15, freeCashFlow: fcf, totalAssets: revenue * 1.35,
      currentAssets: revenue * 0.42, cash: revenue * 0.18, receivables: revenue * 0.12,
      ppeNet: revenue * 0.35, totalLiabilities: revenue * 0.58, currentLiabilities: revenue * 0.24,
      longTermDebt: revenue * 0.24, totalDebt: revenue * 0.28, equity: revenue * 0.77,
      retainedEarnings: revenue * 0.46, sga: revenue * 0.14, depreciation: revenue * 0.05,
      shares, eps,
    },
    prior: {
      revenue: revenue * 0.91, grossProfit: revenue * 0.91 * 0.46, netIncome: netIncome * 0.88,
      operatingCashFlow: fcf * 1.04, totalAssets: revenue * 1.3, currentAssets: revenue * 0.38,
      receivables: revenue * 0.115, ppeNet: revenue * 0.33, currentLiabilities: revenue * 0.25,
      longTermDebt: revenue * 0.27, sga: revenue * 0.135, depreciation: revenue * 0.048,
      shares: shares * 1.01,
    },
  };
}

export function computeLocalValuation(
  rawSymbol: string,
  override?: ValuationOverride | null
): LocalValuationResult {
  const inst = resolveInstrument(rawSymbol);
  if (!inst.isEquity) {
    return {
      symbol: inst.symbol,
      name: inst.name,
      isEquity: false,
      currentPrice: 0,
      compositeFairValue: null,
      mispricingPct: null,
      verdict: "Non-Equity",
      activeModelIds: [],
      waccPct: 0,
      fcfGrowth5yPct: 0,
      terminalGrowthPct: 0,
      evSalesBand: null,
      models: [],
      piotroski: null,
      altman: null,
      beneish: null,
    };
  }

  const snap = EQUITY_SEED[inst.ticker] ?? buildGenericEquitySnapshot(inst.ticker);
  const wacc = override?.waccPct !== undefined ? override.waccPct / 100 : snap.wacc;
  const fcfGrowth =
    override?.fcfGrowth5yPct !== undefined ? override.fcfGrowth5yPct / 100 : snap.fcfGrowth5y;
  const gTerm =
    override?.terminalGrowthPct !== undefined
      ? override.terminalGrowthPct / 100
      : snap.terminalGrowth;

  const safeWacc = Math.max(wacc, gTerm + 0.015);
  const c = snap.current;
  const p = snap.prior;

  // 1. 2-Stage DCF
  let pvExplicit = 0;
  let fcfT = c.freeCashFlow;
  for (let yr = 1; yr <= 5; yr++) {
    fcfT *= 1 + fcfGrowth;
    pvExplicit += fcfT / Math.pow(1 + safeWacc, yr);
  }
  const tvDcf = (fcfT * (1 + gTerm)) / (safeWacc - gTerm);
  const pvTvDcf = tvDcf / Math.pow(1 + safeWacc, 5);
  const eqDcf = pvExplicit + pvTvDcf + c.cash - c.totalDebt;
  const dcfFv = Math.max(eqDcf / c.shares, 0.01);

  // 2. EVA
  const nopat = c.operatingIncome * (1 - snap.taxRate);
  const ic0 = Math.max(c.totalDebt + c.equity - c.cash, c.equity * 0.65, 1);
  const eva0 = nopat - safeWacc * ic0;
  const gEva = Math.min(fcfGrowth, 0.18);
  let pvEvaExp = 0;
  let evaT = eva0;
  for (let yr = 1; yr <= 5; yr++) {
    evaT *= 1 + gEva;
    pvEvaExp += evaT / Math.pow(1 + safeWacc, yr);
  }
  const pvEvaTv = ((evaT * (1 + gTerm)) / (safeWacc - gTerm)) / Math.pow(1 + safeWacc, 5);
  const eqEva = ic0 + pvEvaExp + pvEvaTv + c.cash - c.totalDebt;
  const evaFv = Math.max(eqEva / c.shares, 0.01);

  // 3. Peter Lynch
  const lynchMult = Math.min(snap.epsGrowth5yPct + snap.dividendYieldPct, 35);
  const lynchFv = Math.max(c.eps * lynchMult, 0.01);

  // 4. EV/Sales Valuation Model & 5-Year Historical Multiple Band
  const mcapCur = snap.price * c.shares;
  const evCur = Math.max(mcapCur + c.totalDebt - c.cash, 1);
  const currentEvSales = Number((evCur / Math.max(c.revenue, 1)).toFixed(2));
  const revGrowthRatio = Math.max(0.85, c.revenue / Math.max(p.revenue, 1));
  const histMultiples = [
    Number((currentEvSales * 0.84).toFixed(2)),
    Number((currentEvSales * 0.96).toFixed(2)),
    Number((currentEvSales * 1.12).toFixed(2)),
    Number((currentEvSales * 1.04).toFixed(2)),
    currentEvSales,
  ];
  const hist5yLowEvSales = Math.min(...histMultiples);
  const hist5yHighEvSales = Math.max(...histMultiples);
  const hist5yAvgEvSales = Number(
    (histMultiples.reduce((s, v) => s + v, 0) / histMultiples.length).toFixed(2)
  );
  // Normalize target EV/Sales toward 5Y median + margin quality adjustment (editable via override)
  const marginBonus = c.freeCashFlow / Math.max(c.revenue, 1) >= 0.25 ? 1.04 : 0.98;
  const targetEvSales = Number(
    (override?.targetEvSales ?? Number((hist5yAvgEvSales * marginBonus).toFixed(2))).toFixed(2)
  );
  const impliedEvFromSales = targetEvSales * c.revenue;
  const impliedEqFromSales = impliedEvFromSales + c.cash - c.totalDebt;
  const evSalesFv = Math.max(impliedEqFromSales / c.shares, 0.01);

  const bandYears = ["FY22", "FY23", "FY24", "FY25", "FY26"];
  const evSalesBand: EvSalesBandSummary = {
    currentEvSales,
    hist5yAvgEvSales,
    hist5yLowEvSales,
    hist5yHighEvSales,
    targetEvSales,
    series: bandYears.map((year, idx) => {
      const stepsBack = 4 - idx;
      const revY = c.revenue / Math.pow(revGrowthRatio, stepsBack);
      const lowP = Math.max((hist5yLowEvSales * revY + c.cash - c.totalDebt) / c.shares, 0.01);
      const midP = Math.max((hist5yAvgEvSales * revY + c.cash - c.totalDebt) / c.shares, 0.01);
      const highP = Math.max((hist5yHighEvSales * revY + c.cash - c.totalDebt) / c.shares, 0.01);
      const actP = Math.max((histMultiples[idx] * revY + c.cash - c.totalDebt) / c.shares, 0.01);
      return {
        year,
        multiple: histMultiples[idx],
        revenueM: Math.round(revY),
        impliedLowPrice: Number(lowP.toFixed(2)),
        impliedMidPrice: Number(midP.toFixed(2)),
        impliedHighPrice: Number(highP.toFixed(2)),
        actualPrice: idx === 4 ? snap.price : Number(actP.toFixed(2)),
      };
    }),
  };

  const enabledSet = new Set(
    override?.enabledModels ?? ["dcf", "eva", "peter_lynch", "ev_sales"]
  );

  const models: ValuationModelResult[] = [
    {
      id: "dcf",
      name: "Discounted Cash Flow (2-Stage DCF)",
      fairValue: Number(dcfFv.toFixed(2)),
      upsidePct: Number((((dcfFv - snap.price) / snap.price) * 100).toFixed(2)),
      enabled: enabledSet.has("dcf"),
      summary: "Projects 5-year FCF compounded at explicit CAGR plus Gordon Growth terminal value.",
      steps: [
        { label: "PV of 5Y Explicit FCF", expression: "Σ FCF₀(1+g)^t / (1+WACC)^t", value: `$${Math.round(pvExplicit).toLocaleString()}M` },
        { label: "PV of Terminal Value", expression: "TV / (1+WACC)^5", value: `$${Math.round(pvTvDcf).toLocaleString()}M` },
        { label: "Intrinsic Equity Value", expression: "EV + Cash - Debt", value: `$${Math.round(eqDcf).toLocaleString()}M` },
        { label: "Fair Value / Share", expression: "Equity / Diluted Shares", value: `$${dcfFv.toFixed(2)}` },
      ],
    },
    {
      id: "eva",
      name: "Economic Value Added (EVA)",
      fairValue: Number(evaFv.toFixed(2)),
      upsidePct: Number((((evaFv - snap.price) / snap.price) * 100).toFixed(2)),
      enabled: enabledSet.has("eva"),
      summary: "Values residual economic profit earned above WACC on invested capital.",
      steps: [
        { label: "NOPAT", expression: "EBIT × (1 - Tax)", value: `$${Math.round(nopat).toLocaleString()}M` },
        { label: "Invested Capital", expression: "Debt + Equity - Cash", value: `$${Math.round(ic0).toLocaleString()}M` },
        { label: "Base Economic Profit", expression: "NOPAT - WACC · IC₀", value: `$${Math.round(eva0).toLocaleString()}M` },
        { label: "Fair Value / Share", expression: "(IC₀ + PV(EVA) + Net Cash) / Shares", value: `$${evaFv.toFixed(2)}` },
      ],
    },
    {
      id: "peter_lynch",
      name: "Peter Lynch Fair Value",
      fairValue: Number(lynchFv.toFixed(2)),
      upsidePct: Number((((lynchFv - snap.price) / snap.price) * 100).toFixed(2)),
      enabled: enabledSet.has("peter_lynch"),
      summary: "PEG = 1.0x growth-adjusted multiple using 5Y EPS growth plus dividend yield.",
      steps: [
        { label: "Trailing Diluted EPS", expression: "Net Income / Shares", value: `$${c.eps.toFixed(2)}` },
        { label: "Fair Multiple", expression: "min(5Y Growth + Div Yield, 35)", value: `${lynchMult.toFixed(2)}x` },
        { label: "Fair Value / Share", expression: "EPS × Fair Multiple", value: `$${lynchFv.toFixed(2)}` },
      ],
    },
    {
      id: "ev_sales",
      name: "EV / Sales Multiple Band",
      fairValue: Number(evSalesFv.toFixed(2)),
      upsidePct: Number((((evSalesFv - snap.price) / snap.price) * 100).toFixed(2)),
      enabled: enabledSet.has("ev_sales"),
      summary: `Applies normalized ${targetEvSales.toFixed(2)}x EV/Sales target (5Y band ${hist5yLowEvSales.toFixed(2)}x–${hist5yHighEvSales.toFixed(2)}x) to TTM revenue.`,
      steps: [
        { label: "Current EV / Sales", expression: "(MktCap + Debt - Cash) / Revenue", value: `${currentEvSales.toFixed(2)}x` },
        { label: "Target EV / Sales", expression: "5Y Avg × Margin Quality Adj.", value: `${targetEvSales.toFixed(2)}x` },
        { label: "Implied Enterprise Value", expression: "Target EV/Sales × Revenue", value: `$${Math.round(impliedEvFromSales).toLocaleString()}M` },
        { label: "Fair Value / Share", expression: "(Implied EV + Cash - Debt) / Shares", value: `$${evSalesFv.toFixed(2)}` },
      ],
    },
  ];

  const active = models.filter((m) => m.enabled);
  const compositeFv =
    active.length > 0
      ? Number((active.reduce((sum, m) => sum + m.fairValue, 0) / active.length).toFixed(2))
      : null;
  const mispricingPct =
    compositeFv !== null
      ? Number((((compositeFv - snap.price) / snap.price) * 100).toFixed(2))
      : null;
  const verdict =
    mispricingPct === null
      ? "Fairly Valued"
      : mispricingPct > 5
      ? "Undervalued"
      : mispricingPct < -5
      ? "Overvalued"
      : "Fairly Valued";

  // Piotroski F-Score (0-9)
  const roaC = c.netIncome / c.totalAssets;
  const roaP = p.netIncome / p.totalAssets;
  const cfoRatio = c.operatingCashFlow / c.totalAssets;
  const levC = c.longTermDebt / c.totalAssets;
  const levP = p.longTermDebt / p.totalAssets;
  const crC = c.currentAssets / c.currentLiabilities;
  const crP = p.currentAssets / p.currentLiabilities;
  const gmC = c.grossProfit / c.revenue;
  const gmP = p.grossProfit / p.revenue;
  const atC = c.revenue / c.totalAssets;
  const atP = p.revenue / p.totalAssets;

  const criteria: PiotroskiCriterion[] = [
    { code: "F_ROA", label: "Positive ROA", passed: roaC > 0, currentValue: `${(roaC * 100).toFixed(1)}%`, priorValue: `${(roaP * 100).toFixed(1)}%` },
    { code: "F_CFO", label: "Positive Operating Cash Flow", passed: c.operatingCashFlow > 0, currentValue: `$${Math.round(c.operatingCashFlow).toLocaleString()}M`, priorValue: `$${Math.round(p.operatingCashFlow).toLocaleString()}M` },
    { code: "F_DROA", label: "Improving ROA (YoY)", passed: roaC > roaP, currentValue: `${(roaC * 100).toFixed(1)}%`, priorValue: `${(roaP * 100).toFixed(1)}%` },
    { code: "F_ACCRUAL", label: "CFO > Net Income", passed: cfoRatio > roaC, currentValue: `${(cfoRatio * 100).toFixed(1)}%`, priorValue: `${(roaC * 100).toFixed(1)}%` },
    { code: "F_DLEVER", label: "Declining Leverage", passed: levC < levP, currentValue: `${(levC * 100).toFixed(1)}%`, priorValue: `${(levP * 100).toFixed(1)}%` },
    { code: "F_DLIQUID", label: "Improving Current Ratio", passed: crC > crP, currentValue: `${crC.toFixed(2)}x`, priorValue: `${crP.toFixed(2)}x` },
    { code: "F_EQ", label: "No Share Dilution", passed: c.shares <= p.shares, currentValue: `${Math.round(c.shares)}M`, priorValue: `${Math.round(p.shares)}M` },
    { code: "F_DMARGIN", label: "Expanding Gross Margin", passed: gmC > gmP, currentValue: `${(gmC * 100).toFixed(1)}%`, priorValue: `${(gmP * 100).toFixed(1)}%` },
    { code: "F_DTURN", label: "Improving Asset Turnover", passed: atC > atP, currentValue: `${atC.toFixed(2)}x`, priorValue: `${atP.toFixed(2)}x` },
  ];
  const fScore = criteria.filter((x) => x.passed).length;

  // Altman Z-Score
  const mcap = snap.price * c.shares;
  const z =
    1.2 * ((c.currentAssets - c.currentLiabilities) / c.totalAssets) +
    1.4 * (c.retainedEarnings / c.totalAssets) +
    3.3 * (c.operatingIncome / c.totalAssets) +
    0.6 * (mcap / c.totalLiabilities) +
    1.0 * (c.revenue / c.totalAssets);
  const zone = z > 2.99 ? "Safe Zone" : z >= 1.81 ? "Grey Zone" : "Distress Zone";

  // Beneish M-Score
  const dsri = (c.receivables / c.revenue) / Math.max(p.receivables / p.revenue, 1e-6);
  const gmi = (p.grossProfit / p.revenue) / Math.max(c.grossProfit / c.revenue, 1e-6);
  const aqi =
    Math.max(1 - (c.currentAssets + c.ppeNet) / c.totalAssets, 0.01) /
    Math.max(1 - (p.currentAssets + p.ppeNet) / p.totalAssets, 0.01);
  const sgi = c.revenue / p.revenue;
  const depi =
    (p.depreciation / (p.depreciation + p.ppeNet)) /
    Math.max(c.depreciation / (c.depreciation + c.ppeNet), 1e-6);
  const sgai = (c.sga / c.revenue) / Math.max(p.sga / p.revenue, 1e-6);
  const lvgi =
    ((c.currentLiabilities + c.longTermDebt) / c.totalAssets) /
    Math.max((p.currentLiabilities + p.longTermDebt) / p.totalAssets, 1e-6);
  const tata = (c.netIncome - c.operatingCashFlow) / c.totalAssets;
  const mScore =
    -4.84 +
    0.92 * dsri +
    0.528 * gmi +
    0.404 * aqi +
    0.892 * sgi +
    0.115 * depi -
    0.172 * sgai +
    4.679 * tata -
    0.327 * lvgi;

  return {
    symbol: inst.symbol,
    name: inst.name,
    isEquity: true,
    currentPrice: snap.price,
    compositeFairValue: compositeFv,
    mispricingPct,
    verdict,
    activeModelIds: active.map((m) => m.id),
    waccPct: Number((safeWacc * 100).toFixed(2)),
    fcfGrowth5yPct: Number((fcfGrowth * 100).toFixed(2)),
    terminalGrowthPct: Number((gTerm * 100).toFixed(2)),
    evSalesBand,
    models,
    piotroski: {
      score: fScore,
      maxScore: 9,
      verdict: fScore >= 7 ? "Strong" : fScore >= 4 ? "Moderate" : "Weak",
      criteria,
    },
    altman: { zScore: Number(z.toFixed(2)), zone },
    beneish: {
      mScore: Number(mScore.toFixed(2)),
      riskFlag: mScore > -1.78 ? "Elevated Risk" : "Clean",
    },
  };
}
