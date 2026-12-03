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
  cotCode?: string;
  seedPrice: number;
  change1dPct: number;
}

export interface MarketCategory {
  id: MarketCategoryId;
  label: string;
  shortLabel: string;
  instruments: MarketInstrument[];
}

export const MARKET_CATEGORIES: MarketCategory[] = [
  {
    id: "stocks",
    label: "Stocks & ETFs",
    shortLabel: "Stocks",
    instruments: [
      { symbol: "NASDAQ:AAPL", ticker: "AAPL", exchange: "NASDAQ", name: "Apple Inc.", sector: "Technology", category: "stocks", isEquity: true, cotCode: "ES1!", seedPrice: 248.5, change1dPct: 0.64 },
      { symbol: "NASDAQ:NVDA", ticker: "NVDA", exchange: "NASDAQ", name: "NVIDIA Corp.", sector: "Semiconductors", category: "stocks", isEquity: true, cotCode: "NQ1!", seedPrice: 154.2, change1dPct: 1.85 },
      { symbol: "NASDAQ:MSFT", ticker: "MSFT", exchange: "NASDAQ", name: "Microsoft Corp.", sector: "Software & Cloud", category: "stocks", isEquity: true, cotCode: "NQ1!", seedPrice: 462.8, change1dPct: 0.42 },
      { symbol: "NASDAQ:GOOGL", ticker: "GOOGL", exchange: "NASDAQ", name: "Alphabet Inc.", sector: "Technology", category: "stocks", isEquity: true, cotCode: "NQ1!", seedPrice: 186.9, change1dPct: 1.68 },
      { symbol: "NASDAQ:AMZN", ticker: "AMZN", exchange: "NASDAQ", name: "Amazon.com Inc.", sector: "Consumer & Cloud", category: "stocks", isEquity: true, cotCode: "NQ1!", seedPrice: 218.4, change1dPct: 2.08 },
      { symbol: "NASDAQ:AMD", ticker: "AMD", exchange: "NASDAQ", name: "Advanced Micro Devices", sector: "Semiconductors", category: "stocks", isEquity: true, cotCode: "NQ1!", seedPrice: 142.6, change1dPct: 1.84 },
      { symbol: "NYSE:JPM", ticker: "JPM", exchange: "NYSE", name: "JPMorgan Chase & Co.", sector: "Financials", category: "stocks", isEquity: true, cotCode: "ES1!", seedPrice: 238.1, change1dPct: 0.78 },
      { symbol: "NYSE:BRK.B", ticker: "BRK.B", exchange: "NYSE", name: "Berkshire Hathaway B", sector: "Financials", category: "stocks", isEquity: true, cotCode: "ES1!", seedPrice: 472.4, change1dPct: 0.35 },
      { symbol: "NASDAQ:META", ticker: "META", exchange: "NASDAQ", name: "Meta Platforms Inc.", sector: "Communication", category: "stocks", isEquity: true, cotCode: "NQ1!", seedPrice: 612.3, change1dPct: -0.48 },
      { symbol: "AMEX:SPY", ticker: "SPY", exchange: "AMEX", name: "SPDR S&P 500 ETF", sector: "Equity ETF", category: "stocks", isEquity: false, cotCode: "ES1!", seedPrice: 604.2, change1dPct: 0.51 },
      { symbol: "NASDAQ:QQQ", ticker: "QQQ", exchange: "NASDAQ", name: "Invesco QQQ Trust", sector: "Tech ETF", category: "stocks", isEquity: false, cotCode: "NQ1!", seedPrice: 518.9, change1dPct: 0.89 },
      { symbol: "AMEX:TLT", ticker: "TLT", exchange: "AMEX", name: "iShares 20+ Yr Treasury ETF", sector: "Bond ETF", category: "stocks", isEquity: false, cotCode: "ZB1!", seedPrice: 92.4, change1dPct: -0.22 },
    ],
  },
  {
    id: "indices",
    label: "Indices",
    shortLabel: "Indices",
    instruments: [
      { symbol: "FOREXCOM:SPXUSD", ticker: "SPXUSD", exchange: "FOREXCOM", name: "S&P 500 Index", sector: "US Equity Index", category: "indices", isEquity: false, cotCode: "ES1!", seedPrice: 6085.0, change1dPct: 0.52 },
      { symbol: "FOREXCOM:NSXUSD", ticker: "NSXUSD", exchange: "FOREXCOM", name: "Nasdaq 100 Index", sector: "US Tech Index", category: "indices", isEquity: false, cotCode: "NQ1!", seedPrice: 21450.0, change1dPct: 0.91 },
      { symbol: "FOREXCOM:DJI", ticker: "DJI", exchange: "FOREXCOM", name: "Dow Jones Industrial Avg", sector: "US Equity Index", category: "indices", isEquity: false, cotCode: "ES1!", seedPrice: 44620.0, change1dPct: 0.34 },
      { symbol: "TVC:VIX", ticker: "VIX", exchange: "TVC", name: "CBOE Volatility Index", sector: "Volatility", category: "indices", isEquity: false, cotCode: "ES1!", seedPrice: 13.85, change1dPct: -3.21 },
      { symbol: "TVC:DXY", ticker: "DXY", exchange: "TVC", name: "US Dollar Index", sector: "FX Index", category: "indices", isEquity: false, cotCode: "6E1!", seedPrice: 105.62, change1dPct: -0.18 },
      { symbol: "INDEX:DEU40", ticker: "DEU40", exchange: "INDEX", name: "DAX 40 Germany", sector: "European Index", category: "indices", isEquity: false, cotCode: "ES1!", seedPrice: 20185.0, change1dPct: 0.67 },
      { symbol: "INDEX:FTSEMIB", ticker: "FTSEMIB", exchange: "INDEX", name: "FTSE MIB Italy", sector: "European Index", category: "indices", isEquity: false, cotCode: "ES1!", seedPrice: 34210.0, change1dPct: 0.45 },
      { symbol: "INDEX:NKY", ticker: "NKY", exchange: "INDEX", name: "Nikkei 225 Japan", sector: "Asia Index", category: "indices", isEquity: false, cotCode: "ES1!", seedPrice: 39420.0, change1dPct: 0.72 },
    ],
  },
  {
    id: "bonds",
    label: "Bonds & Yields",
    shortLabel: "Bonds",
    instruments: [
      { symbol: "TVC:US10Y", ticker: "US10Y", exchange: "TVC", name: "US 10-Year Treasury Yield", sector: "US Rates", category: "bonds", isEquity: false, cotCode: "ZB1!", seedPrice: 4.21, change1dPct: -0.45 },
      { symbol: "TVC:US02Y", ticker: "US02Y", exchange: "TVC", name: "US 2-Year Treasury Yield", sector: "US Rates", category: "bonds", isEquity: false, cotCode: "ZB1!", seedPrice: 4.12, change1dPct: -0.24 },
      { symbol: "TVC:DE10Y", ticker: "DE10Y", exchange: "TVC", name: "Germany 10-Year Bund Yield", sector: "EU Rates", category: "bonds", isEquity: false, cotCode: "ZB1!", seedPrice: 2.14, change1dPct: -0.32 },
      { symbol: "TVC:IT10Y", ticker: "IT10Y", exchange: "TVC", name: "Italy 10-Year BTP Yield", sector: "EU Rates", category: "bonds", isEquity: false, cotCode: "ZB1!", seedPrice: 3.31, change1dPct: -0.58 },
      { symbol: "EUREX:FGBL1!", ticker: "FGBL1!", exchange: "EUREX", name: "Euro-Bund Futures", sector: "EU Bond Futures", category: "bonds", isEquity: false, cotCode: "ZB1!", seedPrice: 134.82, change1dPct: 0.28 },
      { symbol: "EUREX:FBTP1!", ticker: "FBTP1!", exchange: "EUREX", name: "Euro-BTP Futures", sector: "EU Bond Futures", category: "bonds", isEquity: false, cotCode: "ZB1!", seedPrice: 121.45, change1dPct: 0.41 },
      { symbol: "CBOT:ZB1!", ticker: "ZB1!", exchange: "CBOT", name: "30-Year US Treasury Bond Futures", sector: "US Bond Futures", category: "bonds", isEquity: false, cotCode: "ZB1!", seedPrice: 118.4, change1dPct: 0.36 },
    ],
  },
  {
    id: "forex",
    label: "Forex",
    shortLabel: "Forex",
    instruments: [
      { symbol: "FX:EURUSD", ticker: "EURUSD", exchange: "FX", name: "Euro / US Dollar", sector: "G10 FX", category: "forex", isEquity: false, cotCode: "6E1!", seedPrice: 1.0845, change1dPct: 0.24 },
      { symbol: "FX:USDJPY", ticker: "USDJPY", exchange: "FX", name: "US Dollar / Japanese Yen", sector: "G10 FX", category: "forex", isEquity: false, cotCode: "6E1!", seedPrice: 149.85, change1dPct: -0.38 },
      { symbol: "FX:GBPUSD", ticker: "GBPUSD", exchange: "FX", name: "British Pound / US Dollar", sector: "G10 FX", category: "forex", isEquity: false, cotCode: "6E1!", seedPrice: 1.2742, change1dPct: 0.19 },
      { symbol: "FX:USDCHF", ticker: "USDCHF", exchange: "FX", name: "US Dollar / Swiss Franc", sector: "G10 FX", category: "forex", isEquity: false, cotCode: "6E1!", seedPrice: 0.8812, change1dPct: -0.15 },
      { symbol: "FX:EURGBP", ticker: "EURGBP", exchange: "FX", name: "Euro / British Pound", sector: "G10 FX", category: "forex", isEquity: false, cotCode: "6E1!", seedPrice: 0.8511, change1dPct: 0.06 },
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
  };
}
