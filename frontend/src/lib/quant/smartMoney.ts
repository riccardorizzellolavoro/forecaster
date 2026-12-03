/**
 * Local SEC Form 4 Insiders & US Congressional PTR Disclosures Engine.
 * Provides rich local seed records across major equities with cluster detection and post-trade returns.
 */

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

const RAW_TRADES: Array<[string, "SEC_FORM_4" | "US_CONGRESS", string, string, string, string, "BUY" | "SELL", string, string, number, number, number, boolean, number]> = [
  ["f4-001", "SEC_FORM_4", "NASDAQ:AMD", "Advanced Micro Devices", "Lisa Su", "Chair & CEO", "BUY", "2026-10-18", "2026-10-20", 42000, 128.4, 142.6, true, 3],
  ["f4-002", "SEC_FORM_4", "NASDAQ:AMD", "Advanced Micro Devices", "Jean Hu", "EVP & CFO", "BUY", "2026-10-19", "2026-10-21", 18500, 129.1, 142.6, true, 3],
  ["f4-003", "SEC_FORM_4", "NASDAQ:AMD", "Advanced Micro Devices", "Mark Papermaster", "EVP & CTO", "BUY", "2026-10-21", "2026-10-23", 15000, 130.6, 142.6, true, 3],
  ["f4-004", "SEC_FORM_4", "NASDAQ:GOOGL", "Alphabet Inc.", "Anat Ashkenazi", "SVP & CFO", "BUY", "2026-11-04", "2026-11-06", 25000, 171.2, 186.9, true, 2],
  ["f4-005", "SEC_FORM_4", "NASDAQ:GOOGL", "Alphabet Inc.", "John Hennessy", "Chair of Board", "BUY", "2026-11-05", "2026-11-07", 14000, 172.5, 186.9, true, 2],
  ["f4-006", "SEC_FORM_4", "NASDAQ:AMZN", "Amazon.com Inc.", "Andrew Jassy", "President & CEO", "BUY", "2026-10-25", "2026-10-28", 30000, 198.8, 218.4, true, 2],
  ["f4-007", "SEC_FORM_4", "NASDAQ:AMZN", "Amazon.com Inc.", "Brian Olsavsky", "SVP & CFO", "BUY", "2026-10-27", "2026-10-29", 12500, 200.4, 218.4, true, 2],
  ["f4-008", "SEC_FORM_4", "NASDAQ:AAPL", "Apple Inc.", "Arthur Levinson", "Chair of Board", "BUY", "2026-11-08", "2026-11-11", 16000, 236.4, 248.5, true, 2],
  ["f4-009", "SEC_FORM_4", "NASDAQ:AAPL", "Apple Inc.", "Kevan Parekh", "SVP & CFO", "BUY", "2026-11-10", "2026-11-12", 8500, 238.1, 248.5, true, 2],
  ["f4-010", "SEC_FORM_4", "NYSE:JPM", "JPMorgan Chase & Co.", "Jamie Dimon", "Chairman & CEO", "BUY", "2026-10-22", "2026-10-24", 22000, 221.3, 238.1, false, 1],
  ["f4-011", "SEC_FORM_4", "NYSE:BRK.B", "Berkshire Hathaway B", "Greg Abel", "Vice Chairman", "BUY", "2026-11-01", "2026-11-03", 12000, 452.0, 472.4, false, 1],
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
