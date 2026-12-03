export type MarketCategoryId =
  | "stocks"
  | "indices"
  | "bonds"
  | "forex"
  | "crypto"
  | "futures";

export interface MarketInstrument {
  symbol: string;       // Canonical TradingView {EXCHANGE}:{TICKER}
  ticker: string;       // Short ticker portion
  exchange: string;     // Exchange prefix
  name: string;
  category: MarketCategoryId;
  isEquity: boolean;
  cotCode?: string;     // Linked CFTC COT contract code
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
      { symbol: "NASDAQ:AAPL", ticker: "AAPL", exchange: "NASDAQ", name: "Apple Inc.", category: "stocks", isEquity: true, cotCode: "ES1!" },
      { symbol: "NASDAQ:NVDA", ticker: "NVDA", exchange: "NASDAQ", name: "NVIDIA Corp.", category: "stocks", isEquity: true, cotCode: "NQ1!" },
      { symbol: "NASDAQ:MSFT", ticker: "MSFT", exchange: "NASDAQ", name: "Microsoft Corp.", category: "stocks", isEquity: true, cotCode: "NQ1!" },
      { symbol: "NYSE:BRK.B", ticker: "BRK.B", exchange: "NYSE", name: "Berkshire Hathaway B", category: "stocks", isEquity: true, cotCode: "ES1!" },
      { symbol: "AMEX:SPY", ticker: "SPY", exchange: "AMEX", name: "SPDR S&P 500 ETF", category: "stocks", isEquity: false, cotCode: "ES1!" },
      { symbol: "NASDAQ:QQQ", ticker: "QQQ", exchange: "NASDAQ", name: "Invesco QQQ Trust", category: "stocks", isEquity: false, cotCode: "NQ1!" },
      { symbol: "AMEX:TLT", ticker: "TLT", exchange: "AMEX", name: "iShares 20+ Yr Treasury ETF", category: "stocks", isEquity: false, cotCode: "ZB1!" },
    ],
  },
  {
    id: "indices",
    label: "Indices",
    shortLabel: "Indices",
    instruments: [
      { symbol: "FOREXCOM:SPXUSD", ticker: "SPXUSD", exchange: "FOREXCOM", name: "S&P 500 Index", category: "indices", isEquity: false, cotCode: "ES1!" },
      { symbol: "FOREXCOM:NSXUSD", ticker: "NSXUSD", exchange: "FOREXCOM", name: "Nasdaq 100 Index", category: "indices", isEquity: false, cotCode: "NQ1!" },
      { symbol: "FOREXCOM:DJI", ticker: "DJI", exchange: "FOREXCOM", name: "Dow Jones Industrial Avg", category: "indices", isEquity: false, cotCode: "ES1!" },
      { symbol: "TVC:VIX", ticker: "VIX", exchange: "TVC", name: "CBOE Volatility Index", category: "indices", isEquity: false, cotCode: "ES1!" },
      { symbol: "TVC:DXY", ticker: "DXY", exchange: "TVC", name: "US Dollar Index", category: "indices", isEquity: false, cotCode: "6E1!" },
      { symbol: "INDEX:DEU40", ticker: "DEU40", exchange: "INDEX", name: "DAX 40 Germany", category: "indices", isEquity: false, cotCode: "ES1!" },
      { symbol: "INDEX:FTSEMIB", ticker: "FTSEMIB", exchange: "INDEX", name: "FTSE MIB Italy", category: "indices", isEquity: false, cotCode: "ES1!" },
      { symbol: "INDEX:NKY", ticker: "NKY", exchange: "INDEX", name: "Nikkei 225 Japan", category: "indices", isEquity: false, cotCode: "ES1!" },
    ],
  },
  {
    id: "bonds",
    label: "Bonds & Yields",
    shortLabel: "Bonds",
    instruments: [
      { symbol: "TVC:US10Y", ticker: "US10Y", exchange: "TVC", name: "US 10-Year Treasury Yield", category: "bonds", isEquity: false, cotCode: "ZB1!" },
      { symbol: "TVC:US02Y", ticker: "US02Y", exchange: "TVC", name: "US 2-Year Treasury Yield", category: "bonds", isEquity: false, cotCode: "ZB1!" },
      { symbol: "TVC:DE10Y", ticker: "DE10Y", exchange: "TVC", name: "Germany 10-Year Bund Yield", category: "bonds", isEquity: false, cotCode: "ZB1!" },
      { symbol: "TVC:IT10Y", ticker: "IT10Y", exchange: "TVC", name: "Italy 10-Year BTP Yield", category: "bonds", isEquity: false, cotCode: "ZB1!" },
      { symbol: "EUREX:FGBL1!", ticker: "FGBL1!", exchange: "EUREX", name: "Euro-Bund Futures", category: "bonds", isEquity: false, cotCode: "ZB1!" },
      { symbol: "EUREX:FBTP1!", ticker: "FBTP1!", exchange: "EUREX", name: "Euro-BTP Futures", category: "bonds", isEquity: false, cotCode: "ZB1!" },
      { symbol: "CBOT:ZB1!", ticker: "ZB1!", exchange: "CBOT", name: "30-Year US Treasury Bond Futures", category: "bonds", isEquity: false, cotCode: "ZB1!" },
    ],
  },
  {
    id: "forex",
    label: "Forex",
    shortLabel: "Forex",
    instruments: [
      { symbol: "FX:EURUSD", ticker: "EURUSD", exchange: "FX", name: "Euro / US Dollar", category: "forex", isEquity: false, cotCode: "6E1!" },
      { symbol: "FX:USDJPY", ticker: "USDJPY", exchange: "FX", name: "US Dollar / Japanese Yen", category: "forex", isEquity: false, cotCode: "6E1!" },
      { symbol: "FX:GBPUSD", ticker: "GBPUSD", exchange: "FX", name: "British Pound / US Dollar", category: "forex", isEquity: false, cotCode: "6E1!" },
      { symbol: "FX:USDCHF", ticker: "USDCHF", exchange: "FX", name: "US Dollar / Swiss Franc", category: "forex", isEquity: false, cotCode: "6E1!" },
      { symbol: "FX:EURGBP", ticker: "EURGBP", exchange: "FX", name: "Euro / British Pound", category: "forex", isEquity: false, cotCode: "6E1!" },
      { symbol: "FX:AUDUSD", ticker: "AUDUSD", exchange: "FX", name: "Australian Dollar / US Dollar", category: "forex", isEquity: false, cotCode: "6E1!" },
    ],
  },
  {
    id: "crypto",
    label: "Crypto",
    shortLabel: "Crypto",
    instruments: [
      { symbol: "BINANCE:BTCUSDT", ticker: "BTCUSDT", exchange: "BINANCE", name: "Bitcoin / Tether", category: "crypto", isEquity: false, cotCode: "BTCUSDT" },
      { symbol: "BINANCE:ETHUSDT", ticker: "ETHUSDT", exchange: "BINANCE", name: "Ethereum / Tether", category: "crypto", isEquity: false, cotCode: "BTCUSDT" },
      { symbol: "BINANCE:SOLUSDT", ticker: "SOLUSDT", exchange: "BINANCE", name: "Solana / Tether", category: "crypto", isEquity: false, cotCode: "BTCUSDT" },
      { symbol: "CRYPTOCAP:TOTAL", ticker: "TOTAL", exchange: "CRYPTOCAP", name: "Total Crypto Market Cap", category: "crypto", isEquity: false, cotCode: "BTCUSDT" },
      { symbol: "CRYPTOCAP:BTC.D", ticker: "BTC.D", exchange: "CRYPTOCAP", name: "Bitcoin Dominance %", category: "crypto", isEquity: false, cotCode: "BTCUSDT" },
    ],
  },
  {
    id: "futures",
    label: "Futures & Commodities",
    shortLabel: "Futures",
    instruments: [
      { symbol: "CME_MINI:ES1!", ticker: "ES1!", exchange: "CME_MINI", name: "E-mini S&P 500 Futures", category: "futures", isEquity: false, cotCode: "ES1!" },
      { symbol: "CME_MINI:NQ1!", ticker: "NQ1!", exchange: "CME_MINI", name: "E-mini Nasdaq 100 Futures", category: "futures", isEquity: false, cotCode: "NQ1!" },
      { symbol: "COMEX:GC1!", ticker: "GC1!", exchange: "COMEX", name: "Gold Futures (COMEX)", category: "futures", isEquity: false, cotCode: "GC1!" },
      { symbol: "COMEX:SI1!", ticker: "SI1!", exchange: "COMEX", name: "Silver Futures (COMEX)", category: "futures", isEquity: false, cotCode: "SI1!" },
      { symbol: "NYMEX:CL1!", ticker: "CL1!", exchange: "NYMEX", name: "WTI Crude Oil Futures", category: "futures", isEquity: false, cotCode: "CL1!" },
      { symbol: "NYMEX:NG1!", ticker: "NG1!", exchange: "NYMEX", name: "Henry Hub Natural Gas", category: "futures", isEquity: false, cotCode: "NG1!" },
      { symbol: "CBOT:ZC1!", ticker: "ZC1!", exchange: "CBOT", name: "Corn Futures (CBOT)", category: "futures", isEquity: false, cotCode: "ZC1!" },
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
  "TVC:US10Y",
  "FX:EURUSD",
  "BINANCE:BTCUSDT",
  "COMEX:GC1!",
];

const NON_EQUITY_EXCHANGES = new Set([
  "FX",
  "FX_IDC",
  "OANDA",
  "FOREXCOM",
  "TVC",
  "INDEX",
  "SP",
  "DJ",
  "BINANCE",
  "COINBASE",
  "BYBIT",
  "KRAKEN",
  "CRYPTOCAP",
  "CME",
  "CME_MINI",
  "CBOT",
  "COMEX",
  "NYMEX",
  "EUREX",
  "ICEUS",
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
    category,
    isEquity,
    cotCode,
  };
}
