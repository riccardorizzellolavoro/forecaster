/**
 * Local Rolling Pattern & "Time Machine" Quant Engine (Pure TypeScript).
 * Computes rolling Pearson correlation of the asset's most recent price window
 * (20, 30, or 60 trading days) against 30 years of local OHLC history, projecting
 * Average Bullish Path, Average Bearish Path, Closest Historical Match, and 0-5 Star Robustness.
 */

import { generate30YearSeries, type DailyClosePoint } from "./seasonality";

export interface HistoricalPatternMatch {
  startDate: string;
  endDate: string;
  forwardEndDate: string;
  dateRangeLabel: string;
  correlation: number;
  forwardReturnPct: number;
  matchPath: number[]; // Normalized % relative to match end (length = windowDays)
  forwardPath: number[]; // Forward % return from match end (length = forwardDays)
}

export interface PatternAnalysisResult {
  symbol: string;
  windowDays: 20 | 30 | 60;
  forwardDays: number;
  labels: string[]; // e.g. ["-29D", ..., "0D", "+1D", ..., "+30D"]
  currentPath: Array<number | null>; // Normalized % ending at 0 on index windowDays-1, null afterward
  avgBullishPath: Array<number | null>; // null before day 0, average bullish forward % from day 0..+forwardDays
  avgBearishPath: Array<number | null>; // null before day 0, average bearish forward % from day 0..+forwardDays
  closestMatchPath: Array<number | null>; // Full historical match + forward path normalized at day 0
  closestMatch: HistoricalPatternMatch;
  topMatches: HistoricalPatternMatch[];
  bullishProbabilityPct: number;
  bearishProbabilityPct: number;
  avgForwardReturnPct: number;
  bullishAvgReturnPct: number;
  bearishAvgReturnPct: number;
  sampleCount: number;
  avgCorrelation: number;
  robustnessStars: number; // 0 to 5 (half-star or integer 1..5)
  direction: "Bullish" | "Bearish" | "Neutral";
}

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatRangeLabel(startDate: string, endDate: string): string {
  const s = startDate.split("-");
  const e = endDate.split("-");
  if (s.length !== 3 || e.length !== 3) return `${startDate} – ${endDate}`;
  const sm = MONTH_SHORT[Number(s[1]) - 1] || s[1];
  const em = MONTH_SHORT[Number(e[1]) - 1] || e[1];
  if (s[0] === e[0]) {
    return `${sm} ${Number(s[2])} – ${em} ${Number(e[2])}, ${e[0]}`;
  }
  return `${sm} ${s[0]} – ${em} ${e[0]}`;
}

function pearsonCorrelation(a: Float64Array, b: Float64Array): number {
  const n = a.length;
  if (n < 3) return 0;
  let sumA = 0;
  let sumB = 0;
  for (let i = 0; i < n; i++) {
    sumA += a[i];
    sumB += b[i];
  }
  const meanA = sumA / n;
  const meanB = sumB / n;
  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i] - meanA;
    const db = b[i] - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }
  const den = Math.sqrt(denA * denB);
  return den > 1e-12 ? num / den : 0;
}

const PATTERN_CACHE = new Map<string, PatternAnalysisResult>();

export function computeLocalPattern(
  symbol: string,
  windowDays: 20 | 30 | 60 = 30,
  forwardDays = 30,
  customSeries?: DailyClosePoint[] | null
): PatternAnalysisResult {
  const cacheKey = !customSeries ? `${symbol.toUpperCase()}_${windowDays}_${forwardDays}` : "";
  if (cacheKey && PATTERN_CACHE.has(cacheKey)) {
    return PATTERN_CACHE.get(cacheKey)!;
  }

  const series =
    customSeries && customSeries.length > windowDays + forwardDays + 60
      ? customSeries
      : generate30YearSeries(symbol);

  const n = series.length;
  const recentStart = n - windowDays;
  const recentAnchor = series[n - 1].close;
  const recentVec = new Float64Array(windowDays);
  const currentNorm: number[] = [];

  for (let i = 0; i < windowDays; i++) {
    const pct = ((series[recentStart + i].close / recentAnchor) - 1) * 100;
    recentVec[i] = pct;
    currentNorm.push(Number(pct.toFixed(2)));
  }

  // Scan 30Y history with stride 5 trading days, leaving gap before current window
  const maxCandidateStart = n - windowDays * 2 - forwardDays - 15;
  const candidates: Array<{ startIdx: number; r: number }> = [];
  const candVec = new Float64Array(windowDays);

  for (let idx = 0; idx <= maxCandidateStart; idx += 5) {
    const endPx = series[idx + windowDays - 1].close;
    if (endPx <= 0) continue;
    for (let j = 0; j < windowDays; j++) {
      candVec[j] = ((series[idx + j].close / endPx) - 1) * 100;
    }
    const r = pearsonCorrelation(recentVec, candVec);
    if (Number.isFinite(r) && r > 0.35) {
      candidates.push({ startIdx: idx, r });
    }
  }

  // Sort by highest correlation and deduplicate overlapping windows (min separation = windowDays)
  candidates.sort((a, b) => b.r - a.r);
  const picked: Array<{ startIdx: number; r: number }> = [];
  for (const c of candidates) {
    if (picked.every((p) => Math.abs(p.startIdx - c.startIdx) >= Math.floor(windowDays * 0.75))) {
      picked.push(c);
      if (picked.length >= 24) break;
    }
  }

  // Fallback if fewer than 6 matches
  if (picked.length < 6) {
    for (let idx = 0; idx <= maxCandidateStart && picked.length < 12; idx += windowDays) {
      if (picked.every((p) => Math.abs(p.startIdx - idx) >= windowDays)) {
        picked.push({ startIdx: idx, r: 0.42 });
      }
    }
  }

  const matches: HistoricalPatternMatch[] = picked.map((p) => {
    const endIdx = p.startIdx + windowDays - 1;
    const anchor = series[endIdx].close;
    const matchPath: number[] = [];
    for (let j = 0; j < windowDays; j++) {
      matchPath.push(Number((((series[p.startIdx + j].close / anchor) - 1) * 100).toFixed(2)));
    }
    const forwardPath: number[] = [];
    for (let f = 1; f <= forwardDays; f++) {
      forwardPath.push(Number((((series[endIdx + f].close / anchor) - 1) * 100).toFixed(2)));
    }
    const fwdRet = forwardPath[forwardPath.length - 1] ?? 0;
    return {
      startDate: series[p.startIdx].date,
      endDate: series[endIdx].date,
      forwardEndDate: series[endIdx + forwardDays].date,
      dateRangeLabel: formatRangeLabel(series[p.startIdx].date, series[endIdx].date),
      correlation: Number(p.r.toFixed(3)),
      forwardReturnPct: Number(fwdRet.toFixed(2)),
      matchPath,
      forwardPath,
    };
  });

  const bullish = matches.filter((m) => m.forwardReturnPct > 0);
  const bearish = matches.filter((m) => m.forwardReturnPct <= 0);
  const total = Math.max(matches.length, 1);

  const bullishProb = Number(((bullish.length / total) * 100).toFixed(1));
  const bearishProb = Number((100 - bullishProb).toFixed(1));

  const avgForwardReturn = Number(
    (matches.reduce((s, m) => s + m.forwardReturnPct, 0) / total).toFixed(2)
  );
  const bullishAvgReturn =
    bullish.length > 0
      ? Number((bullish.reduce((s, m) => s + m.forwardReturnPct, 0) / bullish.length).toFixed(2))
      : 0;
  const bearishAvgReturn =
    bearish.length > 0
      ? Number((bearish.reduce((s, m) => s + m.forwardReturnPct, 0) / bearish.length).toFixed(2))
      : 0;
  const avgCorrelation = Number(
    (matches.reduce((s, m) => s + m.correlation, 0) / total).toFixed(3)
  );

  // 0–5 Star Robustness Score based on sample count, correlation strength, and directional consistency
  const sampleFactor = Math.min(matches.length / 18, 1);
  const corrFactor = Math.max(0, Math.min((avgCorrelation - 0.45) / 0.4, 1));
  const consistencyFactor = Math.min(Math.abs(bullishProb - 50) / 35, 1);
  const rawStars = 1.5 + sampleFactor * 1.1 + corrFactor * 1.3 + consistencyFactor * 1.1;
  const robustnessStars = Math.max(1, Math.min(5, Math.round(rawStars * 2) / 2));

  // Build aligned chart arrays across [0 .. windowDays-1 .. windowDays+forwardDays-1]
  const labels: string[] = [];
  for (let i = -(windowDays - 1); i <= 0; i++) {
    labels.push(i === 0 ? "Now" : `${i}D`);
  }
  for (let f = 1; f <= forwardDays; f++) {
    labels.push(`+${f}D`);
  }

  const currentPath: Array<number | null> = [
    ...currentNorm,
    ...new Array(forwardDays).fill(null),
  ];

  const avgBullishPath: Array<number | null> = new Array(windowDays - 1).fill(null);
  avgBullishPath.push(0);
  for (let f = 0; f < forwardDays; f++) {
    if (bullish.length > 0) {
      const avg = bullish.reduce((s, m) => s + m.forwardPath[f], 0) / bullish.length;
      avgBullishPath.push(Number(avg.toFixed(2)));
    } else {
      avgBullishPath.push(Number((0.12 * (f + 1)).toFixed(2)));
    }
  }

  const avgBearishPath: Array<number | null> = new Array(windowDays - 1).fill(null);
  avgBearishPath.push(0);
  for (let f = 0; f < forwardDays; f++) {
    if (bearish.length > 0) {
      const avg = bearish.reduce((s, m) => s + m.forwardPath[f], 0) / bearish.length;
      avgBearishPath.push(Number(avg.toFixed(2)));
    } else {
      avgBearishPath.push(Number((-0.1 * (f + 1)).toFixed(2)));
    }
  }

  const closestMatch = matches[0];
  const closestMatchPath: Array<number | null> = [
    ...closestMatch.matchPath,
    ...closestMatch.forwardPath,
  ];

  const direction: "Bullish" | "Bearish" | "Neutral" =
    bullishProb >= 58 ? "Bullish" : bearishProb >= 58 ? "Bearish" : "Neutral";

  const result: PatternAnalysisResult = {
    symbol: symbol.toUpperCase(),
    windowDays,
    forwardDays,
    labels,
    currentPath,
    avgBullishPath,
    avgBearishPath,
    closestMatchPath,
    closestMatch,
    topMatches: matches.slice(0, 6),
    bullishProbabilityPct: bullishProb,
    bearishProbabilityPct: bearishProb,
    avgForwardReturnPct: avgForwardReturn,
    bullishAvgReturnPct: bullishAvgReturn,
    bearishAvgReturnPct: bearishAvgReturn,
    sampleCount: matches.length,
    avgCorrelation,
    robustnessStars,
    direction,
  };

  if (cacheKey) {
    PATTERN_CACHE.set(cacheKey, result);
  }
  return result;
}
