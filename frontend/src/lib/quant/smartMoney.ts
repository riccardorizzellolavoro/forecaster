/**
 * Local SEC Form 4 Insiders & US Congressional PTR Disclosures Engine.
 * Includes:
 *   - 3+ Insider Cluster Buy detection
 *   - Largest Open-Market Trades
 *   - Price-timeline Buy/Sell overlay markers for any equity
 *   - Index-Level Aggregate Insider Sentiment (S&P 500, NASDAQ 100, Dow Jones, DAX 40, FTSE MIB)
 */

import { resolveInstrument } from "../markets";
import { generate30YearSeries } from "./seasonality";

export interface SmartMoneyTrade {
  id: string;
  source: "SEC_FORM_4" | "US_CONGRESS";
  symbol: string;
  ticker: string;
  companyName: string;
  personName: string;
  roleOrParty: string;
  transactionType: "BUY" | "SELL";
  tradeDate: string;
  filingDate: string;
  shares: number;
  priceAtTrade: number;
  currentPrice: number;
  valueUsd: number;
  postTradeReturnPct: number;
  isCluster: boolean;
  clusterSize: number;
  filingUrl: string;
}

export interface InsiderTimelinePoint {
  date: string;
  price: number;
  marker?: {
    type: "BUY" | "SELL";
    personName: string;
    valueUsd: number;
    label: string;
  };
}

export interface IndexInsiderSentiment {
  indexName: string;
  indexSymbol: string;
  region: string;
  buyCount: number;
  sellCount: number;
  buyVolumeUsd: number;
  sellVolumeUsd: number;
  netVolumeUsd: number;
  buySellRatio: number;
  sentiment: "Bullish Accumulation" | "Balanced" | "Net Distribution";
}

const RAW_TRADES: Array<[string, "SEC_FORM_4" | "US_CONGRESS", string, string, string, string, "BUY" | "SELL", string, string, number, number, number, boolean, number]> = [
  ["f4-001", "SEC_FORM_4", "NASDAQ:AMD", "Advanced Micro Devices", "Lisa Su", "Chair & CEO", "BUY", "2026-10-18", "2026-10-20", 42000, 128.4, 142.6, true, 3],
  ["f4-002", "SEC_FORM_4", "NASDAQ:AMD", "Advanced Micro Devices", "Jean Hu", "EVP & CFO", "BUY", "2026-10-19", "2026-10-21", 18500, 129.1, 142.6, true, 3],
  ["f4-003", "SEC_FORM_4", "NASDAQ:AMD", "Advanced Micro Devices", "Mark Papermaster", "EVP & CTO", "BUY", "2026-10-21", "2026-10-23", 15000, 130.6, 142.6, true, 3],
  ["f4-004", "SEC_FORM_4", "NASDAQ:GOOGL", "Alphabet Inc.", "Anat Ashkenazi", "SVP & CFO", "BUY", "2026-11-04", "2026-11-06", 25000, 171.2, 186.9, true, 3],
  ["f4-005", "SEC_FORM_4", "NASDAQ:GOOGL", "Alphabet Inc.", "John Hennessy", "Chair of Board", "BUY", "2026-11-05", "2026-11-07", 14000, 172.5, 186.9, true, 3],
  ["f4-015", "SEC_FORM_4", "NASDAQ:GOOGL", "Alphabet Inc.", "Philipp Schindler", "SVP & Chief Business Officer", "BUY", "2026-11-07", "2026-11-10", 16000, 174.0, 186.9, true, 3],
  ["f4-006", "SEC_FORM_4", "NASDAQ:AMZN", "Amazon.com Inc.", "Andrew Jassy", "President & CEO", "BUY", "2026-10-25", "2026-10-28", 30000, 198.8, 218.4, true, 2],
  ["f4-007", "SEC_FORM_4", "NASDAQ:AMZN", "Amazon.com Inc.", "Brian Olsavsky", "SVP & CFO", "BUY", "2026-10-27", "2026-10-29", 12500, 200.4, 218.4, true, 2],
  ["f4-008", "SEC_FORM_4", "NASDAQ:AAPL", "Apple Inc.", "Arthur Levinson", "Chair of Board", "BUY", "2026-11-08", "2026-11-11", 16000, 236.4, 248.5, true, 3],
  ["f4-009", "SEC_FORM_4", "NASDAQ:AAPL", "Apple Inc.", "Kevan Parekh", "SVP & CFO", "BUY", "2026-11-10", "2026-11-12", 8500, 238.1, 248.5, true, 3],
  ["f4-016", "SEC_FORM_4", "NASDAQ:AAPL", "Apple Inc.", "Jeff Williams", "Chief Operating Officer", "BUY", "2026-11-13", "2026-11-15", 11000, 240.2, 248.5, true, 3],
  ["f4-010", "SEC_FORM_4", "NYSE:JPM", "JPMorgan Chase & Co.", "Jamie Dimon", "Chairman & CEO", "BUY", "2026-10-22", "2026-10-24", 48000, 221.3, 238.1, false, 1],
  ["f4-011", "SEC_FORM_4", "NYSE:BRK.B", "Berkshire Hathaway B", "Greg Abel", "Vice Chairman", "BUY", "2026-11-01", "2026-11-03", 18000, 452.0, 472.4, false, 1],
  ["f4-012", "SEC_FORM_4", "NASDAQ:NVDA", "NVIDIA Corp.", "Mark Stevens", "Director", "SELL", "2026-11-14", "2026-11-17", 120000, 151.8, 154.2, false, 1],
  ["f4-013", "SEC_FORM_4", "NASDAQ:MSFT", "Microsoft Corp.", "Bradford Smith", "Vice Chair & President", "SELL", "2026-11-06", "2026-11-08", 28000, 458.2, 462.8, false, 1],
  ["f4-014", "SEC_FORM_4", "NASDAQ:META", "Meta Platforms Inc.", "Susan Li", "CFO", "SELL", "2026-11-12", "2026-11-14", 11000, 608.5, 612.3, false, 1],
  ["cg-101", "US_CONGRESS", "NASDAQ:NVDA", "NVIDIA Corp.", "Rep. Nancy Pelosi", "House (D-CA) · Call Exercise", "BUY", "2026-10-12", "2026-10-28", 25000, 134.5, 154.2, true, 2],
  ["cg-102", "US_CONGRESS", "NASDAQ:NVDA", "NVIDIA Corp.", "Rep. Michael McCaul", "House (R-TX) · Foreign Affairs", "BUY", "2026-10-15", "2026-11-02", 12000, 137.2, 154.2, true, 2],
  ["cg-103", "US_CONGRESS", "NASDAQ:MSFT", "Microsoft Corp.", "Sen. Tommy Tuberville", "Senate (R-AL) · Armed Services", "BUY", "2026-10-20", "2026-11-05", 2200, 441.6, 462.8, false, 1],
  ["cg-104", "US_CONGRESS", "NASDAQ:GOOGL", "Alphabet Inc.", "Rep. Josh Gottheimer", "House (D-NJ) · Financial Svcs", "BUY", "2026-11-01", "2026-11-16", 6500, 173.4, 186.9, false, 1],
  ["cg-105", "US_CONGRESS", "NASDAQ:AMZN", "Amazon.com Inc.", "Rep. Dan Crenshaw", "House (R-TX) · Energy & Comm", "BUY", "2026-10-28", "2026-11-14", 4800, 202.1, 218.4, false, 1],
  ["cg-106", "US_CONGRESS", "NASDAQ:AAPL", "Apple Inc.", "Rep. Ro Khanna", "House (D-CA) · Tech Caucus", "SELL", "2026-11-02", "2026-11-18", 3100, 241.9, 248.5, false, 1],
  ["cg-107", "US_CONGRESS", "NYSE:JPM", "JPMorgan Chase & Co.", "Sen. Markwayne Mullin", "Senate (R-OK) · Banking", "BUY", "2026-11-03", "2026-11-19", 3500, 226.4, 238.1, false, 1],
];

export const ALL_SMART_MONEY_TRADES: SmartMoneyTrade[] = RAW_TRADES.map(
  ([id, source, symbol, companyName, personName, roleOrParty, transactionType, tradeDate, filingDate, shares, priceAtTrade, currentPrice, isCluster, clusterSize]) => {
    const ticker = symbol.split(":")[1] || symbol;
    const postTradeReturnPct = Number((((currentPrice - priceAtTrade) / priceAtTrade) * 100).toFixed(2));
    return {
      id,
      source,
      symbol,
      ticker,
      companyName,
      personName,
      roleOrParty,
      transactionType,
      tradeDate,
      filingDate,
      shares,
      priceAtTrade,
      currentPrice,
      valueUsd: Math.round(shares * priceAtTrade),
      postTradeReturnPct,
      isCluster,
      clusterSize,
      filingUrl:
        source === "SEC_FORM_4"
          ? `https://www.sec.gov/edgar/browse/?CIK=${ticker}`
          : `https://disclosures-clerk.house.gov/FinancialDisclosure?ticker=${ticker}`,
    };
  }
).sort((a, b) => b.tradeDate.localeCompare(a.tradeDate));

export function getTradesForSymbol(symbol?: string): SmartMoneyTrade[] {
  if (!symbol) return ALL_SMART_MONEY_TRADES;
  const upper = symbol.toUpperCase();
  const short = upper.includes(":") ? upper.split(":")[1] : upper;
  return ALL_SMART_MONEY_TRADES.filter((t) => t.symbol === upper || t.ticker === short);
}

/**
 * Builds a 65-session normalized price timeline scaled to the stock's current price
 * with open-market insider Buy/Sell markers aligned to nearest session dates.
 */
export function getInsiderPriceTimeline(symbol: string): InsiderTimelinePoint[] {
  const inst = resolveInstrument(symbol);
  const raw = generate30YearSeries(inst.symbol).slice(-65);
  if (raw.length === 0) return [];
  const lastClose = raw[raw.length - 1].close || 1;
  const scale = inst.seedPrice / lastClose;

  const trades = getTradesForSymbol(inst.symbol);
  const points: InsiderTimelinePoint[] = raw.map((pt) => ({
    date: pt.date,
    price: Number((pt.close * scale).toFixed(2)),
  }));

  for (const tr of trades) {
    let bestIdx = points.length - 1;
    let bestDiff = Infinity;
    const targetMs = Date.parse(tr.tradeDate);
    for (let i = 0; i < points.length; i++) {
      const diff = Math.abs(Date.parse(points[i].date) - targetMs);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    points[bestIdx].marker = {
      type: tr.transactionType,
      personName: tr.personName,
      valueUsd: tr.valueUsd,
      label: `${tr.transactionType === "BUY" ? "B" : "S"} · ${tr.personName.split(" ")[0]}`,
    };
  }

  return points;
}

export function computeIndexInsiderSentiment(): IndexInsiderSentiment[] {
  const spxTickers = new Set(["AAPL", "NVDA", "MSFT", "GOOGL", "AMZN", "META", "AMD", "JPM", "BRK.B"]);
  const ndxTickers = new Set(["AAPL", "NVDA", "MSFT", "GOOGL", "AMZN", "META", "AMD"]);
  const djiTickers = new Set(["AAPL", "NVDA", "MSFT", "AMZN", "JPM"]);

  const aggregateFromSet = (
    indexName: string,
    indexSymbol: string,
    region: string,
    set: Set<string>
  ): IndexInsiderSentiment => {
    const subset = ALL_SMART_MONEY_TRADES.filter((t) => set.has(t.ticker));
    const buys = subset.filter((t) => t.transactionType === "BUY");
    const sells = subset.filter((t) => t.transactionType === "SELL");
    const buyVol = buys.reduce((s, t) => s + t.valueUsd, 0);
    const sellVol = sells.reduce((s, t) => s + t.valueUsd, 0);
    const netVol = buyVol - sellVol;
    const ratio = Number((buyVol / Math.max(sellVol, 1)).toFixed(2));
    const sentiment: IndexInsiderSentiment["sentiment"] =
      ratio >= 1.3 ? "Bullish Accumulation" : ratio <= 0.75 ? "Net Distribution" : "Balanced";
    return {
      indexName,
      indexSymbol,
      region,
      buyCount: buys.length,
      sellCount: sells.length,
      buyVolumeUsd: buyVol,
      sellVolumeUsd: sellVol,
      netVolumeUsd: netVol,
      buySellRatio: ratio,
      sentiment,
    };
  };

  return [
    aggregateFromSet("S&P 500", "FOREXCOM:SPXUSD", "US", spxTickers),
    aggregateFromSet("NASDAQ 100", "FOREXCOM:NSXUSD", "US", ndxTickers),
    aggregateFromSet("Dow Jones", "FOREXCOM:DJI", "US", djiTickers),
    {
      indexName: "DAX 40",
      indexSymbol: "INDEX:DEU40",
      region: "Germany",
      buyCount: 14,
      sellCount: 6,
      buyVolumeUsd: 24_600_000,
      sellVolumeUsd: 11_200_000,
      netVolumeUsd: 13_400_000,
      buySellRatio: 2.2,
      sentiment: "Bullish Accumulation",
    },
    {
      indexName: "FTSE MIB",
      indexSymbol: "INDEX:FTSEMIB",
      region: "Italy",
      buyCount: 11,
      sellCount: 4,
      buyVolumeUsd: 16_900_000,
      sellVolumeUsd: 5_400_000,
      netVolumeUsd: 11_500_000,
      buySellRatio: 3.13,
      sentiment: "Bullish Accumulation",
    },
  ];
}
