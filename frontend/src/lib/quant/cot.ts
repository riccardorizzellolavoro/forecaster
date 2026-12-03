/**
 * Local CFTC Commitment of Traders (COT) Engine + Live CFTC.gov SODA API / Local CSV Refresh.
 */

export interface CotPoint {
  date: string;
  price: number;
  commercial_net: number;
  large_spec_net: number;
  small_trader_net: number;
  open_interest: number;
  commercial_percentile_52w: number;
  large_spec_percentile_52w: number;
}

export interface CotContractMeta {
  code: string;
  name: string;
  category: string;
  cftcMarketCode: string;
  basePrice: number;
  commCenter: number;
  commAmp: number;
  endBias: number;
  seed: number;
}

export interface CotSeries {
  code: string;
  name: string;
  category: string;
  source: string;
  commercialPercentile52w: number;
  largeSpecPercentile52w: number;
  signal: "Bullish Extreme" | "Bearish Extreme" | "Neutral";
  points: CotPoint[];
}

export const COT_CONTRACTS: CotContractMeta[] = [
  { code: "ES1!", name: "E-mini S&P 500 (CME)", category: "Indices", cftcMarketCode: "13874A", basePrice: 6085, commCenter: 42000, commAmp: 155000, endBias: 0.3, seed: 71 },
  { code: "NQ1!", name: "E-mini Nasdaq 100 (CME)", category: "Indices", cftcMarketCode: "209742", basePrice: 21450, commCenter: -12000, commAmp: 62000, endBias: -0.25, seed: 72 },
  { code: "ZB1!", name: "30Y US Treasury Bond (CBOT)", category: "Bonds", cftcMarketCode: "020601", basePrice: 118.4, commCenter: 65000, commAmp: 98000, endBias: 1.15, seed: 73 },
  { code: "6E1!", name: "Euro FX Futures (CME)", category: "Forex", cftcMarketCode: "099741", basePrice: 1.0845, commCenter: -14000, commAmp: 112000, endBias: 1.2, seed: 74 },
  { code: "GC1!", name: "Gold Futures (COMEX)", category: "Commodities", cftcMarketCode: "088691", basePrice: 2684.5, commCenter: -185000, commAmp: 95000, endBias: -1.35, seed: 75 },
  { code: "SI1!", name: "Silver Futures (COMEX)", category: "Commodities", cftcMarketCode: "084691", basePrice: 31.4, commCenter: -48000, commAmp: 28000, endBias: -0.65, seed: 76 },
  { code: "CL1!", name: "WTI Crude Oil (NYMEX)", category: "Energy", cftcMarketCode: "067651", basePrice: 71.4, commCenter: -210000, commAmp: 120000, endBias: 1.3, seed: 77 },
  { code: "NG1!", name: "Natural Gas (NYMEX)", category: "Energy", cftcMarketCode: "023651", basePrice: 3.12, commCenter: 18000, commAmp: 85000, endBias: 0.75, seed: 78 },
  { code: "ZC1!", name: "Corn Futures (CBOT)", category: "Agriculture", cftcMarketCode: "002602", basePrice: 438.5, commCenter: -95000, commAmp: 180000, endBias: 0.95, seed: 79 },
  { code: "BTCUSDT", name: "Bitcoin Futures (CME)", category: "Crypto", cftcMarketCode: "133741", basePrice: 96420, commCenter: -6200, commAmp: 5400, endBias: -1.4, seed: 80 },
];

function rolling52wPercentile(values: number[]): number[] {
  return values.map((val, i) => {
    const slice = values.slice(Math.max(0, i - 51), i + 1);
    const lo = Math.min(...slice);
    const hi = Math.max(...slice);
    if (hi - lo < 1e-6) return 50;
    return Number((((val - lo) / (hi - lo)) * 100).toFixed(1));
  });
}

function finalizeCotSeries(
  meta: CotContractMeta,
  rawRows: Array<{
    date: string;
    price: number;
    commercial_net: number;
    large_spec_net: number;
    small_trader_net: number;
    open_interest: number;
  }>,
  source: string
): CotSeries {
  const commPct = rolling52wPercentile(rawRows.map((r) => r.commercial_net));
  const specPct = rolling52wPercentile(rawRows.map((r) => r.large_spec_net));

  const points: CotPoint[] = rawRows.map((r, i) => ({
    ...r,
    commercial_percentile_52w: commPct[i],
    large_spec_percentile_52w: specPct[i],
  }));

  const latestComm = commPct[commPct.length - 1] ?? 50;
  const latestSpec = specPct[specPct.length - 1] ?? 50;
  const signal =
    latestComm >= 80
      ? "Bullish Extreme"
      : latestComm <= 20 || latestSpec >= 85
      ? "Bearish Extreme"
      : "Neutral";

  return {
    code: meta.code,
    name: meta.name,
    category: meta.category,
    source,
    commercialPercentile52w: latestComm,
    largeSpecPercentile52w: latestSpec,
    signal,
    points,
  };
}

export function getLocalCotSeries(code: string): CotSeries {
  const meta = COT_CONTRACTS.find((c) => c.code === code) ?? COT_CONTRACTS[0];
  const n = 156;
  const endDate = new Date("2026-12-01T00:00:00Z");
  const rows: Array<{
    date: string;
    price: number;
    commercial_net: number;
    large_spec_net: number;
    small_trader_net: number;
    open_interest: number;
  }> = [];

  for (let i = 0; i < n; i++) {
    const dt = new Date(endDate.getTime() - (n - 1 - i) * 7 * 86400 * 1000);
    const t = i / (n - 1);
    const wave =
      0.62 * Math.sin(2 * Math.PI * 2.1 * t + meta.seed * 0.3) +
      0.22 * Math.cos(2 * Math.PI * 4.3 * t) +
      Math.pow(t, 2.5) * meta.endBias;
    const clamped = Math.max(-1.15, Math.min(1.15, wave));
    const commNet = Math.round(meta.commCenter + meta.commAmp * clamped);
    const specNet = Math.round(-commNet * 0.91 + Math.sin(i * 0.7) * meta.commAmp * 0.08);
    const smallNet = -(commNet + specNet);
    const price = Number(
      (meta.basePrice * (0.86 + 0.14 * t + 0.06 * Math.sin(2 * Math.PI * 1.6 * t + meta.seed))).toFixed(
        meta.basePrice < 10 ? 4 : 2
      )
    );
    rows.push({
      date: dt.toISOString().slice(0, 10),
      price,
      commercial_net: commNet,
      large_spec_net: specNet,
      small_trader_net: smallNet,
      open_interest: Math.round(Math.abs(meta.commAmp) * 4.8 * (1 + 0.12 * Math.sin(i * 0.2))),
    });
  }

  return finalizeCotSeries(meta, rows, "Local Embedded COT Dataset");
}

export async function fetchLiveCftcCot(code: string): Promise<CotSeries> {
  const meta = COT_CONTRACTS.find((c) => c.code === code) ?? COT_CONTRACTS[0];
  const url = `https://publicreporting.cftc.gov/resource/6dca-aqww.json?cftc_contract_market_code=${meta.cftcMarketCode}&$order=report_date_as_yyyy_mm_dd%20DESC&$limit=156`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`CFTC API HTTP ${res.status}`);
  const rows = (await res.json()) as Array<Record<string, string>>;
  if (!Array.isArray(rows) || rows.length < 10) {
    throw new Error("Insufficient CFTC rows returned");
  }

  const parsed = rows
    .reverse()
    .map((r, idx) => {
      const commLong = Number(r.comm_positions_long_all || 0);
      const commShort = Number(r.comm_positions_short_all || 0);
      const specLong = Number(r.noncomm_positions_long_all || 0);
      const specShort = Number(r.noncomm_positions_short_all || 0);
      const smallLong = Number(r.nonrept_positions_long_all || 0);
      const smallShort = Number(r.nonrept_positions_short_all || 0);
      return {
        date: String(r.report_date_as_yyyy_mm_dd || "").slice(0, 10),
        price: Number((meta.basePrice * (0.9 + (0.1 * idx) / rows.length)).toFixed(2)),
        commercial_net: Math.round(commLong - commShort),
        large_spec_net: Math.round(specLong - specShort),
        small_trader_net: Math.round(smallLong - smallShort),
        open_interest: Math.round(Number(r.open_interest_all || 0)),
      };
    })
    .filter((r) => r.date.length === 10);

  return finalizeCotSeries(meta, parsed, "CFTC.gov Live SODA API");
}

export function parseCotCsv(code: string, csvText: string): CotSeries {
  const meta = COT_CONTRACTS.find((c) => c.code === code) ?? COT_CONTRACTS[0];
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 5) throw new Error("CSV must have header + at least 4 weekly rows.");

  const header = lines[0].toLowerCase().split(",");
  const idx = (keys: string[], fallback: number) => {
    const found = header.findIndex((h) => keys.some((k) => h.includes(k)));
    return found >= 0 ? found : fallback;
  };
  const dCol = idx(["date"], 0);
  const cCol = idx(["commercial", "comm_net"], 1);
  const sCol = idx(["spec", "noncomm"], 2);
  const smCol = idx(["small", "nonrept"], 3);
  const pCol = idx(["price", "close"], 4);

  const parsed = lines
    .slice(1)
    .map((line) => {
      const cols = line.split(",");
      return {
        date: (cols[dCol] || "").trim().slice(0, 10),
        commercial_net: Math.round(Number(cols[cCol] || 0)),
        large_spec_net: Math.round(Number(cols[sCol] || 0)),
        small_trader_net: Math.round(Number(cols[smCol] || 0)),
        price: Number(cols[pCol] || meta.basePrice),
        open_interest: Math.abs(Math.round(Number(cols[cCol] || 0))) * 4,
      };
    })
    .filter((r) => r.date.length === 10);

  if (parsed.length < 4) throw new Error("No valid dated COT rows parsed from CSV.");
  return finalizeCotSeries(meta, parsed, "Imported Local COT CSV");
}
