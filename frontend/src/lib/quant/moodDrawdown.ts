/**
 * Local Market Mood Meter (MMM) & Drawdown Analyzer Engine (Pure TypeScript).
 *
 * Computes 3 normalized price/volume oscillators strictly locally:
 *   1. Advanced DPO (Detrended Price Oscillator normalized by rolling 60D std dev)
 *   2. Wyckoff Cause/Effect (volume-weighted effort vs. result oscillator)
 *   3. Speed Indicator (smoothed rate-of-change acceleration)
 * Averages them into the composite Market Mood Meter scaled from -100 (Extreme Panic)
 * to +100 (Extreme FOMO), detects Price/MMM divergences and Zero-Line crosses,
 * and computes underwater drawdown curves + top 5 historical drawdown episodes.
 */

import { generate30YearSeries, type DailyClosePoint } from "./seasonality";

export interface MoodPoint {
  date: string;
  close: number;
  dpo: number;
  wyckoff: number;
  speed: number;
  mmm: number;
  signal?: "Bullish Divergence" | "Bearish Divergence" | "Bullish Zero Cross" | "Bearish Zero Cross";
}

export interface MoodEvent {
  date: string;
  type: "Bullish Divergence" | "Bearish Divergence" | "Bullish Zero Cross" | "Bearish Zero Cross";
  mmmValue: number;
  price: number;
  tone: "emerald" | "rose";
}

export interface DrawdownEpisode {
  rank: number;
  peakDate: string;
  troughDate: string;
  recoveryDate: string | null;
  depthPct: number;
  durationDays: number;
  recoveryDays: number | null;
}

export interface DrawdownPoint {
  date: string;
  drawdownPct: number;
  close: number;
}

export interface MoodAndDrawdownResult {
  symbol: string;
  currentMmm: number;
  currentDpo: number;
  currentWyckoff: number;
  currentSpeed: number;
  zone: "Extreme Panic" | "Oversold" | "Neutral" | "Overbought" | "Extreme FOMO";
  tone: "emerald" | "rose" | "neutral";
  activeDivergence: "Bullish Divergence" | "Bearish Divergence" | null;
  recentZeroCross: "Bullish Zero Cross" | "Bearish Zero Cross" | null;
  history: MoodPoint[]; // Last ~260 trading days (~1 year)
  events: MoodEvent[];
  drawdown: {
    currentDrawdownPct: number;
    maxDrawdownPct: number;
    avgRecoveryDays: number;
    athPrice: number;
    athDate: string;
    curve: DrawdownPoint[]; // Last ~5 years sampled cleanly
    topEpisodes: DrawdownEpisode[];
  };
}

function clamp100(x: number): number {
  return Number(Math.max(-100, Math.min(100, x)).toFixed(1));
}

function scaleZ(z: number, divisor = 1.75): number {
  return clamp100(Math.tanh(z / divisor) * 100);
}

function rollingStd(arr: number[], endIdx: number, win: number): number {
  const start = Math.max(0, endIdx - win + 1);
  const len = endIdx - start + 1;
  if (len < 2) return 1;
  let sum = 0;
  for (let i = start; i <= endIdx; i++) sum += arr[i];
  const mean = sum / len;
  let sq = 0;
  for (let i = start; i <= endIdx; i++) {
    const d = arr[i] - mean;
    sq += d * d;
  }
  return Math.sqrt(sq / len) || 1e-6;
}

function deterministicVolume(symbol: string, idx: number, absRet: number): number {
  const base = 1_000_000 + ((symbol.charCodeAt(0) * 131 + idx * 17) % 500_000);
  const wave = 0.75 + 0.5 * Math.abs(Math.sin(idx * 0.27 + symbol.length));
  return base * wave * (1 + absRet * 22);
}

const MOOD_CACHE = new Map<string, MoodAndDrawdownResult>();

export function computeMoodAndDrawdown(
  symbol: string,
  customSeries?: DailyClosePoint[] | null
): MoodAndDrawdownResult {
  const key = !customSeries ? symbol.toUpperCase() : "";
  if (key && MOOD_CACHE.has(key)) return MOOD_CACHE.get(key)!;

  const series =
    customSeries && customSeries.length > 120 ? customSeries : generate30YearSeries(symbol);
  const n = series.length;

  // Use last 380 trading days for accurate MMM warmup + 252D display
  const startIdx = Math.max(0, n - 380);
  const slice = series.slice(startIdx);
  const m = slice.length;

  const closes = slice.map((p) => p.close);
  const rets: number[] = new Array(m).fill(0);
  const vols: number[] = new Array(m).fill(1);
  for (let i = 1; i < m; i++) {
    rets[i] = (closes[i] - closes[i - 1]) / Math.max(closes[i - 1], 1e-9);
    vols[i] = deterministicVolume(symbol, i, Math.abs(rets[i]));
  }

  // 1. Raw Advanced DPO: Close - SMA(20) shifted back 11 bars
  const sma20: number[] = new Array(m).fill(closes[0]);
  const rawDpo: number[] = new Array(m).fill(0);
  let sum20 = 0;
  for (let i = 0; i < m; i++) {
    sum20 += closes[i];
    if (i >= 20) sum20 -= closes[i - 20];
    sma20[i] = i >= 19 ? sum20 / 20 : sum20 / (i + 1);
    const shiftedSma = sma20[Math.max(0, i - 11)];
    rawDpo[i] = (closes[i] - shiftedSma) / Math.max(shiftedSma, 1e-9);
  }

  // 2. Raw Wyckoff Cause/Effect: Volume-weighted effort vs result over 18 bars
  const rawWyckoff: number[] = new Array(m).fill(0);
  for (let i = 1; i < m; i++) {
    const winStart = Math.max(1, i - 17);
    let avgVol = 0;
    for (let j = winStart; j <= i; j++) avgVol += vols[j];
    avgVol /= i - winStart + 1;

    let effortResult = 0;
    let totalWeight = 0;
    for (let j = winStart; j <= i; j++) {
      const volRatio = vols[j] / Math.max(avgVol, 1);
      effortResult += rets[j] * volRatio;
      totalWeight += volRatio;
    }
    rawWyckoff[i] = effortResult / Math.max(totalWeight, 1e-6);
  }

  // 3. Raw Speed Indicator: Smoothed acceleration (ROC10 - ROC20)
  const rawSpeedUn: number[] = new Array(m).fill(0);
  const rawSpeed: number[] = new Array(m).fill(0);
  for (let i = 0; i < m; i++) {
    const roc10 = i >= 10 ? (closes[i] / closes[i - 10]) - 1 : 0;
    const roc20 = i >= 20 ? (closes[i] / closes[i - 20]) - 1 : 0;
    rawSpeedUn[i] = roc10 - 0.55 * roc20;
    rawSpeed[i] = i === 0 ? rawSpeedUn[0] : rawSpeed[i - 1] * 0.65 + rawSpeedUn[i] * 0.35;
  }

  // Normalize all three to [-100, +100] and blend into MMM
  const moodPoints: MoodPoint[] = [];
  for (let i = 65; i < m; i++) {
    const dpoStd = rollingStd(rawDpo, i, 60);
    const wycStd = rollingStd(rawWyckoff, i, 60);
    const spdStd = rollingStd(rawSpeed, i, 60);

    const dpo = scaleZ(rawDpo[i] / dpoStd, 1.55);
    const wyckoff = scaleZ(rawWyckoff[i] / wycStd, 1.55);
    const speed = scaleZ(rawSpeed[i] / spdStd, 1.55);
    const mmm = clamp100((dpo + wyckoff + speed) / 3);

    moodPoints.push({
      date: slice[i].date,
      close: Number(closes[i].toFixed(2)),
      dpo,
      wyckoff,
      speed,
      mmm,
    });
  }

  // Keep last 240 points (~1 year)
  const history = moodPoints.slice(-240);
  const events: MoodEvent[] = [];

  // Detect Zero-Line Crosses & Price/MMM Divergences
  for (let i = 15; i < history.length; i++) {
    const prev = history[i - 1];
    const curr = history[i];

    // Zero-line reversal crosses
    if (prev.mmm <= 0 && curr.mmm > 0 && curr.mmm - prev.mmm >= 4) {
      curr.signal = "Bullish Zero Cross";
      events.push({
        date: curr.date,
        type: "Bullish Zero Cross",
        mmmValue: curr.mmm,
        price: curr.close,
        tone: "emerald",
      });
    } else if (prev.mmm >= 0 && curr.mmm < 0 && prev.mmm - curr.mmm >= 4) {
      curr.signal = "Bearish Zero Cross";
      events.push({
        date: curr.date,
        type: "Bearish Zero Cross",
        mmmValue: curr.mmm,
        price: curr.close,
        tone: "rose",
      });
    }

    // Price vs MMM Divergence over 14-bar lookback pivot
    if (i >= 20 && i % 6 === 0) {
      const look = history[i - 14];
      const priceLower = curr.close < look.close * 0.985;
      const mmmHigher = curr.mmm > look.mmm + 12 && look.mmm < -20;
      const priceHigher = curr.close > look.close * 1.015;
      const mmmLower = curr.mmm < look.mmm - 12 && look.mmm > 20;

      if (priceLower && mmmHigher) {
        curr.signal = "Bullish Divergence";
        events.push({
          date: curr.date,
          type: "Bullish Divergence",
          mmmValue: curr.mmm,
          price: curr.close,
          tone: "emerald",
        });
      } else if (priceHigher && mmmLower) {
        curr.signal = "Bearish Divergence";
        events.push({
          date: curr.date,
          type: "Bearish Divergence",
          mmmValue: curr.mmm,
          price: curr.close,
          tone: "rose",
        });
      }
    }
  }

  const latest = history[history.length - 1] ?? {
    date: "2026-11-30",
    close: 100,
    dpo: 0,
    wyckoff: 0,
    speed: 0,
    mmm: 0,
  };

  let zone: MoodAndDrawdownResult["zone"] = "Neutral";
  let tone: MoodAndDrawdownResult["tone"] = "neutral";
  if (latest.mmm <= -70) {
    zone = "Extreme Panic";
    tone = "emerald"; // Contrarian oversold opportunity
  } else if (latest.mmm <= -50) {
    zone = "Oversold";
    tone = "emerald";
  } else if (latest.mmm >= 70) {
    zone = "Extreme FOMO";
    tone = "rose";
  } else if (latest.mmm >= 50) {
    zone = "Overbought";
    tone = "rose";
  }

  const recentEvents = events.slice(-10).reverse();
  const activeDivergence =
    (recentEvents.find(
      (e) => e.type === "Bullish Divergence" || e.type === "Bearish Divergence"
    )?.type as "Bullish Divergence" | "Bearish Divergence" | undefined) ?? null;

  const recentZeroCross =
    (recentEvents.find(
      (e) => e.type === "Bullish Zero Cross" || e.type === "Bearish Zero Cross"
    )?.type as "Bullish Zero Cross" | "Bearish Zero Cross" | undefined) ?? null;

  // ==================== DRAWDOWN ANALYZER ====================
  let runningPeak = series[0].close;
  let runningPeakDate = series[0].date;
  let runningPeakIdx = 0;

  let inEpisode = false;
  let epPeakDate = series[0].date;
  let epPeakIdx = 0;
  let epTroughDate = series[0].date;
  let epTroughDd = 0;

  const episodes: Omit<DrawdownEpisode, "rank">[] = [];
  const allDdCurve: DrawdownPoint[] = [];

  for (let i = 0; i < n; i++) {
    const pt = series[i];
    if (pt.close >= runningPeak) {
      if (inEpisode && epTroughDd <= -3) {
        episodes.push({
          peakDate: epPeakDate,
          troughDate: epTroughDate,
          recoveryDate: pt.date,
          depthPct: Number(epTroughDd.toFixed(2)),
          durationDays: Math.max(1, Math.round((i - epPeakIdx) * 1.4)),
          recoveryDays: Math.max(1, Math.round((i - epPeakIdx) * 1.4)),
        });
      }
      runningPeak = pt.close;
      runningPeakDate = pt.date;
      runningPeakIdx = i;
      inEpisode = false;
      epTroughDd = 0;
    } else {
      const dd = ((pt.close / runningPeak) - 1) * 100;
      if (!inEpisode) {
        inEpisode = true;
        epPeakDate = runningPeakDate;
        epPeakIdx = runningPeakIdx;
        epTroughDate = pt.date;
        epTroughDd = dd;
      } else if (dd < epTroughDd) {
        epTroughDd = dd;
        epTroughDate = pt.date;
      }
    }

    const currDd = ((pt.close / runningPeak) - 1) * 100;
    allDdCurve.push({
      date: pt.date,
      drawdownPct: Number(currDd.toFixed(2)),
      close: Number(pt.close.toFixed(2)),
    });
  }

  if (inEpisode && epTroughDd <= -1.5) {
    episodes.push({
      peakDate: epPeakDate,
      troughDate: epTroughDate,
      recoveryDate: null,
      depthPct: Number(epTroughDd.toFixed(2)),
      durationDays: Math.max(1, Math.round((n - 1 - epPeakIdx) * 1.4)),
      recoveryDays: null,
    });
  }

  episodes.sort((a, b) => a.depthPct - b.depthPct);
  const topEpisodes: DrawdownEpisode[] = episodes.slice(0, 5).map((ep, idx) => ({
    rank: idx + 1,
    ...ep,
  }));

  const recovered = episodes.filter((e) => e.recoveryDays !== null);
  const avgRecoveryDays =
    recovered.length > 0
      ? Math.round(recovered.reduce((s, e) => s + (e.recoveryDays ?? 0), 0) / recovered.length)
      : 45;

  // Sample last ~5 years (~1260 trading days, step 3 for crisp rendering)
  const recentDd = allDdCurve.slice(-1260);
  const sampledDd = recentDd.filter((_, idx) => idx % 3 === 0 || idx === recentDd.length - 1);
  const currentDrawdownPct = allDdCurve[allDdCurve.length - 1]?.drawdownPct ?? 0;
  const maxDrawdownPct = topEpisodes[0]?.depthPct ?? currentDrawdownPct;

  const result: MoodAndDrawdownResult = {
    symbol: symbol.toUpperCase(),
    currentMmm: latest.mmm,
    currentDpo: latest.dpo,
    currentWyckoff: latest.wyckoff,
    currentSpeed: latest.speed,
    zone,
    tone,
    activeDivergence,
    recentZeroCross,
    history,
    events: recentEvents,
    drawdown: {
      currentDrawdownPct,
      maxDrawdownPct,
      avgRecoveryDays,
      athPrice: Number(runningPeak.toFixed(2)),
      athDate: runningPeakDate,
      curve: sampledDd,
      topEpisodes,
    },
  };

  if (key) MOOD_CACHE.set(key, result);
  return result;
}
