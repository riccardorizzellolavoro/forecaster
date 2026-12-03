export type MarketCategoryId =
  | "stocks"
  | "indices"
  | "bonds"
  | "forex"
  | "crypto"
  | "futures";

export interface MarketInstrument {
  symbol: string;
  ticker: string;
  exchange: string;
  name: string;
  sector: string;
  category: MarketCategoryId;
  isEquity: boolean;
  isSectorEtf?: boolean;
  cotCode?: string;
  seedPrice: number;
  change1dPct: number;
  marketCapB?: number;
  country?: string;
}

export interface MarketCategory {
  id: MarketCategoryId;
  label: string;
  shortLabel: string;
  instruments: MarketInstrument[];
}

export const SECTOR_ETF_SYMBOLS = [
  "AMEX:XLK",
  "AMEX:XLF",
  "AMEX:XLV",
  "AMEX:XLE",
  "AMEX:XLI",
  "AMEX:XLY",
  "AMEX:XLP",
  "AMEX:XLU",
  "AMEX:XLB",
  "AMEX:XLRE",
  "AMEX:XLC",
] as const;

export const MARKET_CATEGORIES: MarketCategory[] = [
  {
    id: "stocks",
    label: "Stocks & ETFs",
    shortLabel: "Stocks",
    instruments: [
      { symbol: "NASDAQ:AAPL", ticker: "AAPL", exchange: "NASDAQ", name: "Apple Inc.", sector: "Technology", category: "stocks", isEquity: true, cotCode: "ES1!", seedPrice: 248.5, change1dPct: 0.64, marketCapB: 3747, country: "US" },
      { symbol: "NASDAQ:NVDA", ticker: "NVDA", exchange: "NASDAQ", name: "NVIDIA Corp.", sector: "Semiconductors", category: "stocks", isEquity: true, cotCode: "NQ1!", seedPrice: 154.2, change1dPct: 1.85, marketCapB: 3778, country: "US" },
      { symbol: "NASDAQ:MSFT", ticker: "MSFT", exchange: "NASDAQ", name: "Microsoft Corp.", sector: "Software & Cloud", category: "stocks", isEquity: true, cotCode: "NQ1!", seedPrice: 462.8, change1dPct: 0.42, marketCapB: 3441, country: "US" },
      { symbol: "NASDAQ:GOOGL", ticker: "GOOGL", exchange: "NASDAQ", name: "Alphabet Inc.", sector: "Technology", category: "stocks", isEquity: true, cotCode: "NQ1!", seedPrice: 186.9, change1dPct: 1.68, marketCapB: 2310, country: "US" },
      { symbol: "NASDAQ:AMZN", ticker: "AMZN", exchange: "NASDAQ", name: "Amazon.com Inc.", sector: "Consumer & Cloud", category: "stocks", isEquity: true, cotCode: "NQ1!", seedPrice: 218.4, change1dPct: 2.08, marketCapB: 2295, country: "US" },
      { symbol: "NASDAQ:META", ticker: "META", exchange: "NASDAQ", name: "Meta Platforms Inc.", sector: "Communication", category: "stocks", isEquity: true, cotCode: "NQ1!", seedPrice: 612.3, change1dPct: -0.48, marketCapB: 1580, country: "US" },
      { symbol: "NYSE:BRK.B", ticker: "BRK.B", exchange: "NYSE", name: "Berkshire Hathaway B", sector: "Financials", category: "stocks", isEquity: true, cotCode: "ES1!", seedPrice: 472.4, change1dPct: 0.35, marketCapB: 1019, country: "US" },
      { symbol: "NYSE:JPM", ticker: "JPM", exchange: "NYSE", name: "JPMorgan Chase & Co.", sector: "Financials", category: "stocks", isEquity: true, cotCode: "ES1!", seedPrice: 238.1, change1dPct: 0.78, marketCapB: 674, country: "US" },
      { symbol: "NASDAQ:AMD", ticker: "AMD", exchange: "NASDAQ", name: "Advanced Micro Devices", sector: "Semiconductors", category: "stocks", isEquity: true, cotCode: "NQ1!", seedPrice: 142.6, change1dPct: 1.84, marketCapB: 231, country: "US" },
      // Breakeven turnaround stocks (5+ consecutive losing quarters -> profitable latest quarter)
      { symbol: "NYSE:SE", ticker: "SE", exchange: "NYSE", name: "Sea Limited", sector: "Consumer & Cloud", category: "stocks", isEquity: true, cotCode: "NQ1!", seedPrice: 102.4, change1dPct: 3.18, marketCapB: 58.4, country: "Singapore" },
      { symbol: "NYSE:SNAP", ticker: "SNAP", exchange: "NYSE", name: "Snap Inc.", sector: "Communication", category: "stocks", isEquity: true, cotCode: "NQ1!", seedPrice: 12.85, change1dPct: 2.64, marketCapB: 21.2, country: "US" },
      { symbol: "NASDAQ:RIVN", ticker: "RIVN", exchange: "NASDAQ", name: "Rivian Automotive Inc.", sector: "Consumer Discretionary", category: "stocks", isEquity: true, cotCode: "NQ1!", seedPrice: 18.4, change1dPct: 4.12, marketCapB: 18.4, country: "US" },
      { symbol: "NASDAQ:ROKU", ticker: "ROKU", exchange: "NASDAQ", name: "Roku Inc.", sector: "Communication", category: "stocks", isEquity: true, cotCode: "NQ1!", seedPrice: 89.6, change1dPct: 2.15, marketCapB: 13.1, country: "US" },
      { symbol: "NYSE:U", ticker: "U", exchange: "NYSE", name: "Unity Software Inc.", sector: "Technology", category: "stocks", isEquity: true, cotCode: "NQ1!", seedPrice: 28.9, change1dPct: 1.94, marketCapB: 11.6, country: "US" },
      // Broad & Bond ETFs
      { symbol: "AMEX:SPY", ticker: "SPY", exchange: "AMEX", name: "SPDR S&P 500 ETF", sector: "Equity ETF", category: "stocks", isEquity: false, cotCode: "ES1!", seedPrice: 604.2, change1dPct: 0.51, marketCapB: 632, country: "US" },
      { symbol: "NASDAQ:QQQ", ticker: "QQQ", exchange: "NASDAQ", name: "Invesco QQQ Trust", sector: "Tech ETF", category: "stocks", isEquity: false, cotCode: "NQ1!", seedPrice: 518.9, change1dPct: 0.89, marketCapB: 318, country: "US" },
      { symbol: "AMEX:TLT", ticker: "TLT", exchange: "AMEX", name: "iShares 20+ Yr Treasury ETF", sector: "Bond ETF", category: "stocks", isEquity: false, cotCode: "ZB1!", seedPrice: 92.4, change1dPct: -0.22, marketCapB: 59, country: "US" },
      // 11 S&P 500 Sector ETFs
      { symbol: "AMEX:XLK", ticker: "XLK", exchange: "AMEX", name: "Technology Select Sector SPDR", sector: "Technology", category: "stocks", isEquity: false, isSectorEtf: true, cotCode: "NQ1!", seedPrice: 238.6, change1dPct: 1.12, marketCapB: 74, country: "US" },
      { symbol: "AMEX:XLF", ticker: "XLF", exchange: "AMEX", name: "Financial Select Sector SPDR", sector: "Financials", category: "stocks", isEquity: false, isSectorEtf: true, cotCode: "ES1!", seedPrice: 49.8, change1dPct: 0.68, marketCapB: 52, country: "US" },
      { symbol: "AMEX:XLV", ticker: "XLV", exchange: "AMEX", name: "Health Care Select Sector SPDR", sector: "Healthcare", category: "stocks", isEquity: false, isSectorEtf: true, cotCode: "ES1!", seedPrice: 146.2, change1dPct: -0.14, marketCapB: 41, country: "US" },
      { symbol: "AMEX:XLE", ticker: "XLE", exchange: "AMEX", name: "Energy Select Sector SPDR", sector: "Energy", category: "stocks", isEquity: false, isSectorEtf: true, cotCode: "CL1!", seedPrice: 94.1, change1dPct: -0.42, marketCapB: 38, country: "US" },
      { symbol: "AMEX:XLI", ticker: "XLI", exchange: "AMEX", name: "Industrial Select Sector SPDR", sector: "Industrials", category: "stocks", isEquity: false, isSectorEtf: true, cotCode: "ES1!", seedPrice: 141.7, change1dPct: 0.84, marketCapB: 24, country: "US" },
      { symbol: "AMEX:XLY", ticker: "XLY", exchange: "AMEX", name: "Consumer Discretionary SPDR", sector: "Consumer Discretionary", category: "stocks", isEquity: false, isSectorEtf: true, cotCode: "ES1!", seedPrice: 221.3, change1dPct: 1.35, marketCapB: 23, country: "US" },
      { symbol: "AMEX:XLP", ticker: "XLP", exchange: "AMEX", name: "Consumer Staples SPDR", sector: "Consumer Staples", category: "stocks", isEquity: false, isSectorEtf: true, cotCode: "ES1!", seedPrice: 81.9, change1dPct: -0.26, marketCapB: 18, country: "US" },
      { symbol: "AMEX:XLU", ticker: "XLU", exchange: "AMEX", name: "Utilities Select Sector SPDR", sector: "Utilities", category: "stocks", isEquity: false, isSectorEtf: true, cotCode: "ZB1!", seedPrice: 79.4, change1dPct: -0.31, marketCapB: 19, country: "US" },
      { symbol: "AMEX:XLB", ticker: "XLB", exchange: "AMEX", name: "Materials Select Sector SPDR", sector: "Materials", category: "stocks", isEquity: false, isSectorEtf: true, cotCode: "GC1!", seedPrice: 93.8, change1dPct: 0.38, marketCapB: 6, country: "US" },
      { symbol: "AMEX:XLRE", ticker: "XLRE", exchange: "AMEX", name: "Real Estate Select Sector SPDR", sector: "Real Estate", category: "stocks", isEquity: false, isSectorEtf: true, cotCode: "ZB1!", seedPrice: 43.2, change1dPct: 0.19, marketCapB: 8, country: "US" },
      { symbol: "AMEX:XLC", ticker: "XLC", exchange: "AMEX", name: "Communication Services SPDR", sector: "Communication", category: "stocks", isEquity: false, isSectorEtf: true, cotCode: "NQ1!", seedPrice: 98.5, change1dPct: 0.94, marketCapB: 21, country: "US" },
    ],
  },
  {
    id: "indices",
    label: "Indices",
    shortLabel: "Indices",
    instruments: [
      { symbol: "FOREXCOM:SPXUSD", ticker: "SPXUSD", exchange: "FOREXCOM", name: "S&P 500 Index", sector: "US Equity Index", category: "indices", isEquity: false, cotCode: "ES1!", seedPrice: 6085.0, change1dPct: 0.52, country: "US" },
      { symbol: "FOREXCOM:NSXUSD", ticker: "NSXUSD", exchange: "FOREXCOM", name: "Nasdaq 100 Index", sector: "US Tech Index", category: "indices", isEquity: false, cotCode: "NQ1!", seedPrice: 21450.0, change1dPct: 0.91, country: "US" },
      { symbol: "FOREXCOM:DJI", ticker: "DJI", exchange: "FOREXCOM", name: "Dow Jones Industrial Avg", sector: "US Equity Index", category: "indices", isEquity: false, cotCode: "ES1!", seedPrice: 44620.0, change1dPct: 0.34, country: "US" },
      { symbol: "TVC:VIX", ticker: "VIX", exchange: "TVC", name: "CBOE Volatility Index", sector: "Volatility", category: "indices", isEquity: false, cotCode: "ES1!", seedPrice: 13.85, change1dPct: -3.21, country: "US" },
      { symbol: "TVC:DXY", ticker: "DXY", exchange: "TVC", name: "US Dollar Index", sector: "FX Index", category: "indices", isEquity: false, cotCode: "6E1!", seedPrice: 105.62, change1dPct: -0.18, country: "US" },
      { symbol: "INDEX:DEU40", ticker: "DEU40", exchange: "INDEX", name: "DAX 40 Germany", sector: "European Index", category: "indices", isEquity: false, cotCode: "ES1!", seedPrice: 20185.0, change1dPct: 0.67, country: "Germany" },
      { symbol: "INDEX:FTSEMIB", ticker: "FTSEMIB", exchange: "INDEX", name: "FTSE MIB Italy", sector: "European Index", category: "indices", isEquity: false, cotCode: "ES1!", seedPrice: 34210.0, change1dPct: 0.45, country: "Italy" },
      { symbol: "INDEX:STOXX50E", ticker: "STOXX50E", exchange: "INDEX", name: "Euro Stoxx 50", sector: "European Index", category: "indices", isEquity: false, cotCode: "6E1!", seedPrice: 4982.0, change1dPct: 0.54, country: "Eurozone" },
      { symbol: "TVC:UKX", ticker: "UKX", exchange: "TVC", name: "FTSE 100 UK", sector: "European Index", category: "indices", isEquity: false, cotCode: "6B1!", seedPrice: 8345.0, change1dPct: 0.31, country: "UK" },
      { symbol: "INDEX:NKY", ticker: "NKY", exchange: "INDEX", name: "Nikkei 225 Japan", sector: "Asia Index", category: "indices", isEquity: false, cotCode: "6J1!", seedPrice: 39420.0, change1dPct: 0.72, country: "Japan" },
    ],
  },
  {
    id: "bonds",
    label: "Bonds & Yields",
    shortLabel: "Bonds",
    instruments: [
      { symbol: "TVC:US10Y", ticker: "US10Y", exchange: "TVC", name: "US 10-Year Treasury Yield", sector: "US Rates", category: "bonds", isEquity: false, cotCode: "ZB1!", seedPrice: 4.21, change1dPct: -0.45, country: "US" },
      { symbol: "TVC:US02Y", ticker: "US02Y", exchange: "TVC", name: "US 2-Year Treasury Yield", sector: "US Rates", category: "bonds", isEquity: false, cotCode: "ZB1!", seedPrice: 4.12, change1dPct: -0.24, country: "US" },
      { symbol: "TVC:DE10Y", ticker: "DE10Y", exchange: "TVC", name: "Germany 10-Year Bund Yield", sector: "EU Rates", category: "bonds", isEquity: false, cotCode: "ZB1!", seedPrice: 2.14, change1dPct: -0.32, country: "Germany" },
      { symbol: "TVC:IT10Y", ticker: "IT10Y", exchange: "TVC", name: "Italy 10-Year BTP Yield", sector: "EU Rates", category: "bonds", isEquity: false, cotCode: "ZB1!", seedPrice: 3.31, change1dPct: -0.58, country: "Italy" },
      { symbol: "EUREX:FGBL1!", ticker: "FGBL1!", exchange: "EUREX", name: "Euro-Bund Futures", sector: "EU Bond Futures", category: "bonds", isEquity: false, cotCode: "ZB1!", seedPrice: 134.82, change1dPct: 0.28, country: "Germany" },
      { symbol: "EUREX:FBTP1!", ticker: "FBTP1!", exchange: "EUREX", name: "Euro-BTP Futures", sector: "EU Bond Futures", category: "bonds", isEquity: false, cotCode: "ZB1!", seedPrice: 121.45, change1dPct: 0.41, country: "Italy" },
      { symbol: "CBOT:ZB1!", ticker: "ZB1!", exchange: "CBOT", name: "30-Year US Treasury Bond Futures", sector: "US Bond Futures", category: "bonds", isEquity: false, cotCode: "ZB1!", seedPrice: 118.4, change1dPct: 0.36, country: "US" },
    ],
  },
  {
    id: "forex",
    label: "Forex",
    shortLabel: "Forex",
    instruments: [
      { symbol: "FX:EURUSD", ticker: "EURUSD", exchange: "FX", name: "Euro / US Dollar", sector: "G10 FX", category: "forex", isEquity: false, cotCode: "6E1!", seedPrice: 1.0845, change1dPct: 0.24 },
      { symbol: "FX:USDJPY", ticker: "USDJPY", exchange: "FX", name: "US Dollar / Japanese Yen", sector: "G10 FX", category: "forex", isEquity: false, cotCode: "6J1!", seedPrice: 149.85, change1dPct: -0.38 },
      { symbol: "FX:GBPUSD", ticker: "GBPUSD", exchange: "FX", name: "British Pound / US Dollar", sector: "G10 FX", category: "forex", isEquity: false, cotCode: "6B1!", seedPrice: 1.2742, change1dPct: 0.19 },
      { symbol: "FX:USDCHF", ticker: "USDCHF", exchange: "FX", name: "US Dollar / Swiss Franc", sector: "G10 FX", category: "forex", isEquity: false, cotCode: "6E1!", seedPrice: 0.8812, change1dPct: -0.15 },
      { symbol: "FX:EURGBP", ticker: "EURGBP", exchange: "FX", name: "Euro / British Pound", sector: "G10 FX", category: "forex", isEquity: false, cotCode: "SYN:EURGBP", seedPrice: 0.8511, change1dPct: 0.06 },
      { symbol: "FX:EURJPY", ticker: "EURJPY", exchange: "FX", name: "Euro / Japanese Yen", sector: "G10 FX", category: "forex", isEquity: false, cotCode: "SYN:EURJPY", seedPrice: 162.51, change1dPct: -0.14 },
      { symbol: "FX:GBPJPY", ticker: "GBPJPY", exchange: "FX", name: "British Pound / Japanese Yen", sector: "G10 FX", category: "forex", isEquity: false, cotCode: "SYN:GBPJPY", seedPrice: 190.94, change1dPct: -0.19 },
      { symbol: "FX:AUDUSD", ticker: "AUDUSD", exchange: "FX", name: "Australian Dollar / US Dollar", sector: "G10 FX", category: "forex", isEquity: false, cotCode: "6E1!", seedPrice: 0.6548, change1dPct: 0.31 },
    ],
  },
  {
    id: "crypto",
    label: "Crypto",
    shortLabel: "Crypto",
    instruments: [
      { symbol: "BINANCE:BTCUSDT", ticker: "BTCUSDT", exchange: "BINANCE", name: "Bitcoin / Tether", sector: "Digital Assets", category: "crypto", isEquity: false, cotCode: "BTCUSDT", seedPrice: 96420.0, change1dPct: 2.84 },
      { symbol: "BINANCE:ETHUSDT", ticker: "ETHUSDT", exchange: "BINANCE", name: "Ethereum / Tether", sector: "Digital Assets", category: "crypto", isEquity: false, cotCode: "BTCUSDT", seedPrice: 3685.0, change1dPct: 3.12 },
      { symbol: "BINANCE:SOLUSDT", ticker: "SOLUSDT", exchange: "BINANCE", name: "Solana / Tether", sector: "Digital Assets", category: "crypto", isEquity: false, cotCode: "BTCUSDT", seedPrice: 238.4, change1dPct: 4.15 },
      { symbol: "CRYPTOCAP:TOTAL", ticker: "TOTAL", exchange: "CRYPTOCAP", name: "Total Crypto Market Cap", sector: "Crypto Index", category: "crypto", isEquity: false, cotCode: "BTCUSDT", seedPrice: 3420.0, change1dPct: 2.41 },
      { symbol: "CRYPTOCAP:BTC.D", ticker: "BTC.D", exchange: "CRYPTOCAP", name: "Bitcoin Dominance %", sector: "Crypto Metric", category: "crypto", isEquity: false, cotCode: "BTCUSDT", seedPrice: 56.4, change1dPct: -0.18 },
    ],
  },
  {
    id: "futures",
    label: "Futures & Commodities",
    shortLabel: "Futures",
    instruments: [
      { symbol: "CME_MINI:ES1!", ticker: "ES1!", exchange: "CME_MINI", name: "E-mini S&P 500 Futures", sector: "Equity Futures", category: "futures", isEquity: false, cotCode: "ES1!", seedPrice: 6085.0, change1dPct: 0.54 },
      { symbol: "CME_MINI:NQ1!", ticker: "NQ1!", exchange: "CME_MINI", name: "E-mini Nasdaq 100 Futures", sector: "Equity Futures", category: "futures", isEquity: false, cotCode: "NQ1!", seedPrice: 21450.0, change1dPct: 0.92 },
      { symbol: "COMEX:GC1!", ticker: "GC1!", exchange: "COMEX", name: "Gold Futures (COMEX)", sector: "Precious Metals", category: "futures", isEquity: false, cotCode: "GC1!", seedPrice: 2684.5, change1dPct: 0.48 },
      { symbol: "COMEX:SI1!", ticker: "SI1!", exchange: "COMEX", name: "Silver Futures (COMEX)", sector: "Precious Metals", category: "futures", isEquity: false, cotCode: "SI1!", seedPrice: 31.42, change1dPct: 0.85 },
      { symbol: "NYMEX:CL1!", ticker: "CL1!", exchange: "NYMEX", name: "WTI Crude Oil Futures", sector: "Energy", category: "futures", isEquity: false, cotCode: "CL1!", seedPrice: 71.4, change1dPct: -0.64 },
      { symbol: "NYMEX:NG1!", ticker: "NG1!", exchange: "NYMEX", name: "Henry Hub Natural Gas", sector: "Energy", category: "futures", isEquity: false, cotCode: "NG1!", seedPrice: 3.12, change1dPct: 1.92 },
      { symbol: "CBOT:ZC1!", ticker: "ZC1!", exchange: "CBOT", name: "Corn Futures (CBOT)", sector: "Agriculture", category: "futures", isEquity: false, cotCode: "ZC1!", seedPrice: 438.5, change1dPct: 0.42 },
    ],
  },
];

export const ALL_INSTRUMENTS: MarketInstrument[] = MARKET_CATEGORIES.flatMap(
  (c) => c.instruments
);

export const DEFAULT_GRID_SYMBOLS = [
  "NASDAQ:NVDA",
  "TVC:US10Y",
  "FX:EURUSD",
  "BINANCE:BTCUSDT",
];

export const DEFAULT_WATCHLIST_SYMBOLS = [
  "NASDAQ:AAPL",
  "NASDAQ:NVDA",
  "NASDAQ:GOOGL",
  "FOREXCOM:SPXUSD",
  "TVC:US10Y",
  "FX:EURUSD",
  "BINANCE:BTCUSDT",
  "COMEX:GC1!",
];

const NON_EQUITY_EXCHANGES = new Set([
  "FX", "FX_IDC", "OANDA", "FOREXCOM", "TVC", "INDEX", "SP", "DJ",
  "BINANCE", "COINBASE", "BYBIT", "KRAKEN", "CRYPTOCAP",
  "CME", "CME_MINI", "CBOT", "COMEX", "NYMEX", "EUREX", "ICEUS",
]);

export function resolveInstrument(rawInput: string): MarketInstrument {
  const cleaned = rawInput.trim().toUpperCase().replace(/\s+/g, "");
  const exact = ALL_INSTRUMENTS.find(
    (i) => i.symbol === cleaned || i.ticker === cleaned
  );
  if (exact) return exact;

  let exchange = "NASDAQ";
  let ticker = cleaned || "AAPL";
  if (cleaned.includes(":")) {
    const [ex, tk] = cleaned.split(":");
    exchange = ex || "NASDAQ";
    ticker = tk || "AAPL";
  }

  const symbol = `${exchange}:${ticker}`;
  let category: MarketCategoryId = "stocks";
  let cotCode: string | undefined = "ES1!";

  if (["FX", "FX_IDC", "OANDA"].includes(exchange)) {
    category = "forex";
    cotCode = "6E1!";
  } else if (["BINANCE", "COINBASE", "BYBIT", "KRAKEN", "CRYPTOCAP"].includes(exchange)) {
    category = "crypto";
    cotCode = "BTCUSDT";
  } else if (
    ["CME", "CME_MINI", "CBOT", "COMEX", "NYMEX", "ICEUS"].includes(exchange) ||
    ticker.endsWith("1!")
  ) {
    category = exchange === "EUREX" || ticker.startsWith("ZB") || ticker.startsWith("ZN") ? "bonds" : "futures";
    cotCode = ticker.startsWith("6E") ? "6E1!" : ticker.startsWith("GC") ? "GC1!" : ticker.startsWith("CL") ? "CL1!" : "ES1!";
  } else if (["TVC", "INDEX", "FOREXCOM"].includes(exchange)) {
    category = ticker.includes("10Y") || ticker.includes("02Y") || ticker.includes("30Y") ? "bonds" : "indices";
    cotCode = category === "bonds" ? "ZB1!" : "ES1!";
  }

  const isEquity =
    !NON_EQUITY_EXCHANGES.has(exchange) &&
    !ticker.endsWith("1!") &&
    !ticker.endsWith("USDT") &&
    category === "stocks";

  return {
    symbol,
    ticker,
    exchange,
    name: `${ticker} (${exchange})`,
    sector: category.toUpperCase(),
    category,
    isEquity,
    cotCode,
    seedPrice: 100,
    change1dPct: 0,
    country: "US",
  };
}
