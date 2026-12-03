/**
 * Local Macro Quant Engine:
 *   1. Sector Map: All 11 S&P 500 Sector ETFs normalized relative performance (1M/3M/6M/1Y),
 *      per-sector Market Mood Meter scores, and derived Economic Cycle Phase.
 *   2. Global Sectors & Industries Comparator: Worldwide stocks across sectors/industries with
 *      country-weight donut breakdown and Top 10 / Top 30 / Top 50 size & geography filters.
 *   3. Expanded Index Rankings: Weighted Fair Value %, Rule of 40, and Market Mood across
 *      8 global indices (S&P 500, NASDAQ 100, Dow Jones, DAX 40, FTSE MIB, Euro Stoxx 50,
 *      FTSE 100, Nikkei 225) + sortable constituent rankings by Momentum (1D..5Y),
 *      Ratios (P/E, EV/Sales, ROE, Debt/Equity, Shareholders Yield), Value Generation & Fair Value.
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

// ==================== GLOBAL SECTORS & INDUSTRIES COMPARATOR ====================

export interface GlobalStockEntry {
  symbol: string;
  ticker: string;
  name: string;
  country: string;
  region: "North America" | "Europe" | "Asia-Pacific";
  sector: string;
  industry: string;
  marketCapB: number;
  pe: number;
  evSales: number;
  roe: number;
  debtEquity: number;
  shareholdersYieldPct: number;
  fairValueUpsidePct: number;
  ruleOf40: number;
  ret1d: number;
  ret1w: number;
  ret1m: number;
  ret3m: number;
  ret6m: number;
  ret1y: number;
  ret5y: number;
  indices: string[]; // membership tags
}

// 50 global benchmark leaders spanning North America, Europe & Asia-Pacific
const GLOBAL_STOCK_SEEDS: Array<
  [string, string, string, "North America" | "Europe" | "Asia-Pacific", string, string, number, number, number, number, number, number, number, number, string[]]
> = [
  ["NASDAQ:NVDA", "NVIDIA Corp.", "United States", "North America", "Technology", "Semiconductors", 3778, 41.3, 23.15, 99.1, 0.10, 0.93, 6.4, 88.0, ["SPX", "NDX", "DJI"]],
  ["NASDAQ:AAPL", "Apple Inc.", "United States", "North America", "Technology", "Consumer Hardware", 3747, 30.2, 9.03, 151.3, 1.17, 3.26, 5.3, 37.1, ["SPX", "NDX", "DJI"]],
  ["NASDAQ:MSFT", "Microsoft Corp.", "United States", "North America", "Technology", "Enterprise Cloud", 3441, 35.1, 12.34, 32.7, 0.16, 1.42, 8.2, 45.4, ["SPX", "NDX", "DJI"]],
  ["NASDAQ:GOOGL", "Alphabet Inc.", "United States", "North America", "Communication", "Digital Ads & Cloud", 2310, 21.0, 5.94, 32.5, 0.04, 2.54, 18.4, 39.2, ["SPX", "NDX"]],
  ["NASDAQ:AMZN", "Amazon.com Inc.", "United States", "North America", "Consumer Discretionary", "E-Commerce & Cloud", 2295, 28.8, 3.30, 27.7, 0.21, -0.50, 14.6, 24.7, ["SPX", "NDX", "DJI"]],
  ["NASDAQ:META", "Meta Platforms", "United States", "North America", "Communication", "Social Platforms", 1580, 24.6, 8.34, 34.1, 0.18, 2.24, 11.2, 44.0, ["SPX", "NDX"]],
  ["NYSE:TSM", "TSMC", "Taiwan", "Asia-Pacific", "Technology", "Semiconductors", 1045, 22.8, 10.60, 28.4, 0.22, 1.65, 16.2, 62.4, ["ASIA"]],
  ["NYSE:BRK.B", "Berkshire Hathaway", "United States", "North America", "Financials", "Diversified Insurance", 1019, 21.6, 2.16, 7.5, 0.20, 1.60, 7.8, 16.0, ["SPX"]],
  ["NYSE:LLY", "Eli Lilly & Co.", "United States", "North America", "Health Care", "Biopharma", 812, 46.2, 17.40, 64.2, 1.84, 0.85, 9.5, 51.2, ["SPX"]],
  ["NASDAQ:AVGO", "Broadcom Inc.", "United States", "North America", "Technology", "Semiconductors", 798, 32.4, 14.80, 24.8, 1.02, 1.94, 10.8, 56.1, ["SPX", "NDX"]],
  ["NYSE:JPM", "JPMorgan Chase", "United States", "North America", "Financials", "Money-Center Banks", 674, 13.3, 3.28, 14.4, 1.19, 4.58, 14.2, 36.4, ["SPX", "DJI"]],
  ["NYSE:V", "Visa Inc.", "United States", "North America", "Financials", "Payments Networks", 618, 27.9, 16.20, 48.2, 0.52, 3.45, 12.1, 68.4, ["SPX", "DJI"]],
  ["NYSE:XOM", "Exxon Mobil", "United States", "North America", "Energy", "Integrated Oil & Gas", 528, 14.2, 1.54, 14.8, 0.16, 6.20, 11.4, 14.2, ["SPX"]],
  ["NYSE:UNH", "UnitedHealth Group", "United States", "North America", "Health Care", "Managed Care", 522, 19.4, 1.38, 22.4, 0.72, 2.95, 13.8, 19.8, ["SPX", "DJI"]],
  ["NYSE:NVO", "Novo Nordisk", "Denmark", "Europe", "Health Care", "Biopharma", 495, 29.8, 11.90, 78.5, 0.34, 2.40, 17.6, 54.8, ["EU50"]],
  ["EURONEXT:MC", "LVMH Moët Hennessy", "France", "Europe", "Consumer Discretionary", "Luxury Goods", 386, 22.4, 4.52, 22.8, 0.44, 2.65, 15.4, 28.4, ["EU50"]],
  ["NASDAQ:ASML", "ASML Holding", "Netherlands", "Europe", "Technology", "Semiconductors", 364, 31.2, 11.40, 46.8, 0.28, 2.15, 19.2, 46.8, ["NDX", "EU50"]],
  ["XETR:SAP", "SAP SE", "Germany", "Europe", "Technology", "Enterprise Cloud", 302, 34.8, 8.20, 16.4, 0.24, 1.80, 8.9, 38.4, ["DAX", "EU50"]],
  ["TSE:7203", "Toyota Motor", "Japan", "Asia-Pacific", "Consumer Discretionary", "Automobiles", 288, 9.6, 0.94, 13.8, 0.92, 4.10, 18.6, 15.4, ["NKY"]],
  ["NYSE:TMO", "Thermo Fisher", "United States", "North America", "Health Care", "Life Sciences", 242, 24.5, 5.95, 14.2, 0.68, 1.85, 11.2, 22.8, ["SPX"]],
  ["NASDAQ:AMD", "Advanced Micro Devices", "United States", "North America", "Technology", "Semiconductors", 231, 25.2, 6.94, 15.1, 0.03, 0.60, 24.2, 58.7, ["SPX", "NDX"]],
  ["LSE:AZN", "AstraZeneca PLC", "United Kingdom", "Europe", "Health Care", "Biopharma", 224, 21.4, 4.82, 19.6, 0.64, 2.45, 14.8, 32.1, ["UKX"]],
  ["LSE:SHEL", "Shell PLC", "United Kingdom", "Europe", "Energy", "Integrated Oil & Gas", 218, 9.8, 0.84, 11.6, 0.41, 8.10, 17.4, 16.5, ["UKX"]],
  ["NYSE:LIN", "Linde PLC", "United Kingdom", "Europe", "Materials", "Industrial Gases", 214, 27.6, 6.85, 16.2, 0.54, 2.85, 7.6, 26.2, ["SPX", "NDX"]],
  ["XETR:SIE", "Siemens AG", "Germany", "Europe", "Industrials", "Industrial Automation", 168, 17.2, 2.24, 15.8, 0.78, 3.60, 14.5, 29.4, ["DAX", "EU50"]],
  ["LSE:HSBA", "HSBC Holdings", "United Kingdom", "Europe", "Financials", "Global Banking", 166, 8.4, 2.45, 13.2, 0.88, 8.90, 16.8, 28.0, ["UKX"]],
  ["EURONEXT:TTE", "TotalEnergies", "France", "Europe", "Energy", "Integrated Oil & Gas", 158, 8.9, 0.86, 15.4, 0.36, 8.45, 19.1, 18.2, ["EU50"]],
  ["TSE:6758", "Sony Group Corp.", "Japan", "Asia-Pacific", "Communication", "Entertainment & Sensors", 142, 17.8, 1.54, 14.1, 0.42, 1.85, 15.2, 21.4, ["NKY"]],
  ["XETR:ALV", "Allianz SE", "Germany", "Europe", "Financials", "Diversified Insurance", 136, 12.1, 1.12, 16.4, 0.48, 5.90, 15.8, 24.5, ["DAX", "EU50"]],
  ["LSE:ULVR", "Unilever PLC", "United Kingdom", "Europe", "Consumer Staples", "Household Products", 134, 18.6, 2.48, 31.4, 1.12, 4.20, 9.4, 21.8, ["UKX"]],
  ["EURONEXT:AIR", "Airbus SE", "France", "Europe", "Industrials", "Aerospace & Defense", 132, 23.4, 1.85, 21.2, 0.56, 1.65, 13.6, 22.0, ["EU50", "DAX"]],
  ["TSE:8306", "Mitsubishi UFJ", "Japan", "Asia-Pacific", "Financials", "Money-Center Banks", 131, 11.4, 2.60, 9.8, 1.05, 4.95, 14.9, 25.2, ["NKY"]],
  ["TSE:6861", "Keyence Corp.", "Japan", "Asia-Pacific", "Technology", "Industrial Sensors", 118, 36.4, 15.80, 14.8, 0.01, 0.85, 11.4, 58.2, ["NKY"]],
  ["TSE:8035", "Tokyo Electron", "Japan", "Asia-Pacific", "Technology", "Semiconductors", 104, 21.8, 5.95, 25.4, 0.04, 2.95, 19.8, 44.6, ["NKY"]],
  ["MIL:RACE", "Ferrari N.V.", "Italy", "Europe", "Consumer Discretionary", "Luxury Autos", 92, 44.2, 11.80, 44.6, 0.72, 1.35, 6.2, 42.8, ["FTSEMIB", "EU50"]],
  ["MIL:UCG", "UniCredit S.p.A.", "Italy", "Europe", "Financials", "European Banking", 84, 7.8, 2.85, 16.8, 0.94, 10.40, 22.4, 38.6, ["FTSEMIB", "EU50"]],
  ["MIL:ISP", "Intesa Sanpaolo", "Italy", "Europe", "Financials", "European Banking", 81, 8.6, 2.74, 14.9, 1.02, 8.80, 18.2, 34.4, ["FTSEMIB", "EU50"]],
  ["MIL:ENEL", "Enel S.p.A.", "Italy", "Europe", "Utilities", "Integrated Utilities", 78, 10.9, 1.48, 15.2, 1.64, 6.20, 14.6, 22.4, ["FTSEMIB", "EU50"]],
  ["LSE:RIO", "Rio Tinto PLC", "United Kingdom", "Europe", "Materials", "Diversified Mining", 96, 10.2, 1.96, 18.4, 0.24, 6.45, 16.2, 23.1, ["UKX"]],
  ["XETR:MBG", "Mercedes-Benz Group", "Germany", "Europe", "Consumer Discretionary", "Automobiles", 66, 6.4, 0.74, 13.4, 0.98, 9.20, 24.5, 17.8, ["DAX", "EU50"]],
  ["NYSE:SE", "Sea Limited", "Singapore", "Asia-Pacific", "Consumer Discretionary", "E-Commerce & Fintech", 58.4, 42.1, 2.86, 9.2, 0.48, -1.10, 15.8, 29.7, ["ASIA"]],
  ["MIL:ENI", "Eni S.p.A.", "Italy", "Europe", "Energy", "Integrated Oil & Gas", 52, 8.4, 0.68, 12.1, 0.45, 8.60, 18.9, 19.4, ["FTSEMIB"]],
  ["XETR:RHM", "Rheinmetall AG", "Germany", "Europe", "Industrials", "Aerospace & Defense", 44, 24.8, 3.65, 22.4, 0.36, 1.45, 16.4, 41.2, ["DAX"]],
  ["TSE:9983", "Fast Retailing", "Japan", "Asia-Pacific", "Consumer Discretionary", "Apparel Retail", 102, 34.2, 4.42, 19.2, 0.22, 0.92, 7.8, 28.6, ["NKY"]],
  ["LSE:REL", "RELX PLC", "United Kingdom", "Europe", "Industrials", "Information Services", 86, 29.4, 7.85, 48.2, 1.45, 2.95, 8.4, 41.0, ["UKX"]],
  ["LSE:DGE", "Diageo PLC", "United Kingdom", "Europe", "Consumer Staples", "Beverages", 72, 17.4, 4.15, 34.8, 1.82, 4.45, 15.6, 22.2, ["UKX"]],
  ["NYSE:CAT", "Caterpillar Inc.", "United States", "North America", "Industrials", "Heavy Machinery", 192, 18.2, 3.24, 54.2, 1.68, 4.25, 6.4, 26.8, ["SPX", "DJI"]],
  ["NYSE:HD", "Home Depot", "United States", "North America", "Consumer Discretionary", "Home Improvement", 408, 26.4, 2.86, 82.0, 2.40, 3.35, 4.8, 18.6, ["SPX", "DJI"]],
  ["NASDAQ:RIVN", "Rivian Automotive", "United States", "North America", "Consumer Discretionary", "Electric Vehicles", 18.4, 48.2, 2.94, 3.6, 0.74, -3.40, 21.4, 42.2, ["SPX"]],
  ["MIL:LDO", "Leonardo S.p.A.", "Italy", "Europe", "Industrials", "Aerospace & Defense", 18.2, 14.6, 1.18, 13.8, 0.42, 1.65, 15.1, 25.6, ["FTSEMIB"]],
];

function computeMomentumForSymbol(symbol: string) {
  const s = generate30YearSeries(symbol);
  const n = s.length;
  const last = s[n - 1]?.close || 100;
  const ret = (barsBack: number) => {
    const prev = s[Math.max(0, n - 1 - barsBack)]?.close || last;
    return Number((((last / prev) - 1) * 100).toFixed(2));
  };
  return {
    ret1d: ret(1),
    ret1w: ret(5),
    ret1m: ret(21),
    ret3m: ret(63),
    ret6m: ret(126),
    ret1y: ret(252),
    ret5y: ret(1260),
  };
}

let GLOBAL_CACHE: GlobalStockEntry[] | null = null;

export function getGlobalStocksUniverse(): GlobalStockEntry[] {
  if (GLOBAL_CACHE) return GLOBAL_CACHE;
  GLOBAL_CACHE = GLOBAL_STOCK_SEEDS.map(
    ([
      symbol,
      name,
      country,
      region,
      sector,
      industry,
      marketCapB,
      pe,
      evSales,
      roe,
      debtEquity,
      shareholdersYieldPct,
      fairValueUpsidePct,
      ruleOf40,
      indices,
    ]) => {
      const mom = computeMomentumForSymbol(symbol);
      return {
        symbol,
        ticker: symbol.split(":")[1] || symbol,
        name,
        country,
        region,
        sector,
        industry,
        marketCapB,
        pe,
        evSales,
        roe,
        debtEquity,
        shareholdersYieldPct,
        fairValueUpsidePct,
        ruleOf40,
        ...mom,
        indices,
      };
    }
  ).sort((a, b) => b.marketCapB - a.marketCapB);
  return GLOBAL_CACHE;
}

export interface GlobalSectorComparisonResult {
  stocks: GlobalStockEntry[];
  countryWeights: Array<{ country: string; weightPct: number; marketCapB: number }>;
  avgFairValuePct: number;
  avgPe: number;
  avgEvSales: number;
  avgRet1y: number;
}

export function computeGlobalSectorsComparison(opts: {
  topN: 10 | 30 | 50;
  region: "All" | "North America" | "Europe" | "Asia-Pacific";
  sector: string;
}): GlobalSectorComparisonResult {
  const universe = getGlobalStocksUniverse();
  const filtered = universe
    .filter((s) => (opts.region === "All" ? true : s.region === opts.region))
    .filter((s) => (opts.sector === "All" ? true : s.sector === opts.sector))
    .slice(0, opts.topN);

  const totalCap = filtered.reduce((sum, s) => sum + s.marketCapB, 0) || 1;
  const byCountry = new Map<string, number>();
  for (const s of filtered) {
    byCountry.set(s.country, (byCountry.get(s.country) ?? 0) + s.marketCapB);
  }
  const countryWeights = Array.from(byCountry.entries())
    .map(([country, marketCapB]) => ({
      country,
      marketCapB: Number(marketCapB.toFixed(1)),
      weightPct: Number(((marketCapB / totalCap) * 100).toFixed(1)),
    }))
    .sort((a, b) => b.weightPct - a.weightPct);

  const n = Math.max(filtered.length, 1);
  return {
    stocks: filtered,
    countryWeights,
    avgFairValuePct: Number((filtered.reduce((a, b) => a + b.fairValueUpsidePct, 0) / n).toFixed(1)),
    avgPe: Number((filtered.reduce((a, b) => a + b.pe, 0) / n).toFixed(1)),
    avgEvSales: Number((filtered.reduce((a, b) => a + b.evSales, 0) / n).toFixed(2)),
    avgRet1y: Number((filtered.reduce((a, b) => a + b.ret1y, 0) / n).toFixed(1)),
  };
}

// ==================== EXPANDED INDEX RANKINGS (8 GLOBAL INDICES) ====================

export interface IndexSectorWeight {
  sector: string;
  weightPct: number;
  fairValueUpsidePct: number;
  ruleOf40: number;
  mmmScore: number;
  topHoldings: string[];
}

export interface IndexRankingRow {
  code: string;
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
  constituentStocks: GlobalStockEntry[];
}

interface IndexBlueprint {
  code: string;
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
    code: "FTSEMIB",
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
    code: "UKX",
    symbol: "TVC:UKX",
    name: "FTSE 100",
    region: "United Kingdom",
    constituents: 100,
    sectors: [
      { sector: "Financials", weightPct: 21.8, fairValueUpsidePct: 16.4, ruleOf40: 29.5, etfSymbol: "AMEX:XLF", topHoldings: ["HSBA", "BARC", "LSEG"] },
      { sector: "Energy & Materials", weightPct: 20.4, fairValueUpsidePct: 17.2, ruleOf40: 21.8, etfSymbol: "AMEX:XLE", topHoldings: ["SHEL", "BP", "RIO"] },
      { sector: "Health Care", weightPct: 14.6, fairValueUpsidePct: 14.8, ruleOf40: 31.6, etfSymbol: "AMEX:XLV", topHoldings: ["AZN", "GSK"] },
      { sector: "Consumer Staples", weightPct: 16.2, fairValueUpsidePct: 12.1, ruleOf40: 22.4, etfSymbol: "AMEX:XLP", topHoldings: ["ULVR", "DGE"] },
      { sector: "Industrials", weightPct: 27.0, fairValueUpsidePct: 10.6, ruleOf40: 34.2, etfSymbol: "AMEX:XLI", topHoldings: ["REL", "RR", "BAE"] },
    ],
  },
  {
    code: "DAX",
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
    code: "EU50",
    symbol: "INDEX:STOXX50E",
    name: "Euro Stoxx 50",
    region: "Eurozone",
    constituents: 50,
    sectors: [
      { sector: "Technology", weightPct: 18.6, fairValueUpsidePct: 15.2, ruleOf40: 43.4, etfSymbol: "AMEX:XLK", topHoldings: ["ASML", "SAP"] },
      { sector: "Financials", weightPct: 22.4, fairValueUpsidePct: 17.4, ruleOf40: 34.8, etfSymbol: "AMEX:XLF", topHoldings: ["ALV", "UCG", "ISP"] },
      { sector: "Consumer Discretionary", weightPct: 18.8, fairValueUpsidePct: 14.6, ruleOf40: 30.2, etfSymbol: "AMEX:XLY", topHoldings: ["MC", "RACE", "MBG"] },
      { sector: "Industrials", weightPct: 20.2, fairValueUpsidePct: 13.8, ruleOf40: 29.6, etfSymbol: "AMEX:XLI", topHoldings: ["SIE", "AIR"] },
      { sector: "Energy & Health", weightPct: 20.0, fairValueUpsidePct: 16.5, ruleOf40: 33.4, etfSymbol: "AMEX:XLE", topHoldings: ["TTE", "NVO"] },
    ],
  },
  {
    code: "NKY",
    symbol: "INDEX:NKY",
    name: "Nikkei 225",
    region: "Japan",
    constituents: 225,
    sectors: [
      { sector: "Technology & Semis", weightPct: 26.4, fairValueUpsidePct: 15.6, ruleOf40: 48.2, etfSymbol: "AMEX:XLK", topHoldings: ["8035", "6861", "6857"] },
      { sector: "Consumer Discretionary", weightPct: 24.8, fairValueUpsidePct: 13.4, ruleOf40: 22.8, etfSymbol: "AMEX:XLY", topHoldings: ["7203", "9983"] },
      { sector: "Communication", weightPct: 16.2, fairValueUpsidePct: 14.8, ruleOf40: 24.5, etfSymbol: "AMEX:XLC", topHoldings: ["6758", "9984"] },
      { sector: "Financials", weightPct: 16.6, fairValueUpsidePct: 14.9, ruleOf40: 25.2, etfSymbol: "AMEX:XLF", topHoldings: ["8306", "8316"] },
      { sector: "Industrials", weightPct: 16.0, fairValueUpsidePct: 11.2, ruleOf40: 23.6, etfSymbol: "AMEX:XLI", topHoldings: ["6501", "8058"] },
    ],
  },
  {
    code: "NDX",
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
    code: "SPX",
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
    code: "DJI",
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
  const universe = getGlobalStocksUniverse();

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

    const constituentStocks = universe.filter((s) => s.indices.includes(idx.code));

    return {
      code: idx.code,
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
      constituentStocks,
    };
  }).sort((a, b) => b.weightedFairValuePct - a.weightedFairValuePct);
}
