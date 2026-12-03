/**
 * Local 10Y / 20Y / 30Y Detrended Seasonality & Date-Window Backtest Engine (Pure TypeScript).
 * Supports deterministic 30-year local histories for any global TradingView symbol plus CSV import.
 */

export interface DailyClosePoint {
  year: number;
  month: number;
  day: number;
  doy: number; // Canonical non-leap 1..365
  date: string;
  close: number;
}

export interface SeasonalPoint {
  day_of_year: number;
  date_label: string;
  month: number;
  day: number;
  curve_10y: number;
  curve_20y: number;
  curve_30y: number;
  daily_avg: number;
  current_year: number | null;
}

export interface MonthlyMatrixSummary {
  month: number; // 1..12
  label: string;
  winRatePct: number;
  avgReturnPct: number;
  medianReturnPct: number;
  sampleYears: number;
}

export interface MonthlyMatrixYearRow {
  year: number;
  months: Array<number | null>; // 12 slots Jan..Dec
  annualReturnPct: number;
}

export interface SeasonalityMonthlyMatrix {
  horizonYears: number;
  months: MonthlyMatrixSummary[];
  rows: MonthlyMatrixYearRow[];
}

export interface SeasonalYearBreakdown {
  year: number;
  start_date: string;
  end_date: string;
  return_pct: number;
  max_drawdown_pct: number;
  profitable: boolean;
}

export interface SeasonalWindowStats {
  start_label: string;
  end_label: string;
  start_day_of_year: number;
  end_day_of_year: number;
  horizon_years: number;
  sample_years: number;
  win_rate_pct: number;
  avg_return_pct: number;
  median_return_pct: number;
  avg_max_drawdown_pct: number;
  worst_max_drawdown_pct: number;
  yearly_breakdown: SeasonalYearBreakdown[];
}

export interface SeasonalityResult {
  symbol: string;
  source: string;
  available_years: number;
  curves: SeasonalPoint[];
  selected_window: SeasonalWindowStats;
  monthly_matrix: SeasonalityMonthlyMatrix;
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_START_DOY = [0, 0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
const DAYS_IN_MONTH = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function doyToLabel(doy: number): { label: string; month: number; day: number } {
  const clamped = Math.max(1, Math.min(365, Math.round(doy)));
  let rem = clamped;
  for (let m = 1; m <= 12; m++) {
    if (rem <= DAYS_IN_MONTH[m]) {
      return {
        label: `${MONTH_NAMES[m - 1]} ${String(rem).padStart(2, "0")}`,
        month: m,
        day: rem,
      };
    }
    rem -= DAYS_IN_MONTH[m];
  }
  return { label: "Dec 31", month: 12, day: 31 };
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function symbolSeed(symbol: string): number {
  let h = 2166136261;
  const s = symbol.toUpperCase();
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const SERIES_CACHE = new Map<string, DailyClosePoint[]>();

export function generate30YearSeries(symbol: string): DailyClosePoint[] {
  const key = symbol.toUpperCase();
  const cached = SERIES_CACHE.get(key);
  if (cached) return cached;

  const seed = symbolSeed(key);
  const rand = mulberry32(seed);
  const phase1 = (rand() - 0.5) * 2.4;
  const phase2 = (rand() - 0.5) * 2.4;
  const amp1 = 0.045 + rand() * 0.045;
  const amp2 = 0.02 + rand() * 0.025;
  const annualVol = key.includes("BTC") || key.includes("SOL") || key.includes("ETH") ? 0.52 : key.includes("FX:") || key.includes("10Y") ? 0.11 : 0.24;
  const dailyVol = annualVol / Math.sqrt(252);
  const decBoost = key.includes("GC1!") || key.includes("AAPL") || key.includes("NVDA") || key.includes("SPX") || key.includes("ES1!") || key.includes("BTC") ? 0.0014 : 0.0005;

  let logPx = Math.log(100);
  const points: DailyClosePoint[] = [];

  for (let year = 1997; year <= 2026; year++) {
    const maxMonth = year === 2026 ? 11 : 12;
    for (let m = 1; m <= maxMonth; m++) {
      const days = DAYS_IN_MONTH[m];
      for (let d = 1; d <= days; d++) {
        // Approximate trading days (~5 of 7 days)
        const dow = (year * 365 + MONTH_START_DOY[m] + d) % 7;
        if (dow === 0 || dow === 6) continue;

        const doy = MONTH_START_DOY[m] + d;
        const theta = (2 * Math.PI * doy) / 365;
        const seasonalDaily =
          amp1 * ((2 * Math.PI) / 252) * Math.cos(theta + phase1) +
          amp2 * 2 * ((2 * Math.PI) / 252) * Math.cos(2 * theta + phase2) +
          (doy >= 318 && doy <= 362 ? decBoost : 0);

        // Box-Muller normal shock
        const u1 = Math.max(rand(), 1e-7);
        const u2 = rand();
        const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);

        logPx += 0.00028 + seasonalDaily + dailyVol * z;
        points.push({
          year,
          month: m,
          day: d,
          doy,
          date: `${year}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
          close: Number(Math.exp(logPx).toFixed(4)),
        });
      }
    }
  }

  SERIES_CACHE.set(key, points);
  return points;
}

export function parseCsvOhlcv(csvText: string): DailyClosePoint[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 30) return [];

  const header = lines[0].toLowerCase().split(",");
  const dateIdx = header.findIndex((h) => h.includes("date") || h.includes("time"));
  const closeIdx = header.findIndex((h) => h.includes("close") || h.includes("price"));
  const dCol = dateIdx >= 0 ? dateIdx : 0;
  const cCol = closeIdx >= 0 ? closeIdx : 4;

  const out: DailyClosePoint[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",");
    const rawDate = (cols[dCol] || "").trim().slice(0, 10);
    const close = Number(cols[cCol]);
    const m = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m || !Number.isFinite(close) || close <= 0) continue;
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Math.min(Number(m[3]), DAYS_IN_MONTH[month] || 28);
    out.push({
      year,
      month,
      day,
      doy: MONTH_START_DOY[month] + day,
      date: rawDate,
      close,
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

function computeDetrendedCurve(byYear: Map<number, DailyClosePoint[]>, years: number[], horizon: number): number[] {
  const validYears = years.filter((y) => (byYear.get(y)?.length ?? 0) >= 140).slice(-horizon);
  if (validYears.length === 0) return new Array(365).fill(0);

  const avgDetrended = new Float64Array(365);

  for (const yr of validYears) {
    const pts = byYear.get(yr)!;
    const daily = new Float64Array(365);
    const seen = new Uint8Array(365);
    for (const p of pts) {
      const idx = Math.max(0, Math.min(364, p.doy - 1));
      daily[idx] = p.close;
      seen[idx] = 1;
    }
    // Forward-fill & back-fill weekends/holidays
    let last = pts[0].close;
    for (let i = 0; i < 365; i++) {
      if (seen[i]) last = daily[i];
      else daily[i] = last;
    }
    const logRets = new Float64Array(365);
    let sum = 0;
    for (let i = 1; i < 365; i++) {
      logRets[i] = Math.log(daily[i] / Math.max(daily[i - 1], 1e-9));
      sum += logRets[i];
    }
    const mean = sum / 364;
    for (let i = 1; i < 365; i++) {
      avgDetrended[i] += (logRets[i] - mean) / validYears.length;
    }
  }

  const curve: number[] = [];
  let cum = 0;
  for (let i = 0; i < 365; i++) {
    cum += avgDetrended[i];
    curve.push(Number(((Math.exp(cum) - 1) * 100).toFixed(2)));
  }
  return curve;
}

function computeDailyAverageCurve(
  byYear: Map<number, DailyClosePoint[]>,
  years: number[],
  horizon: number
): number[] {
  const validYears = years.filter((y) => (byYear.get(y)?.length ?? 0) >= 140).slice(-horizon);
  if (validYears.length === 0) return new Array(365).fill(0);

  const avgDailyLogRet = new Float64Array(365);
  for (const yr of validYears) {
    const pts = byYear.get(yr)!;
    const daily = new Float64Array(365);
    const seen = new Uint8Array(365);
    for (const p of pts) {
      const idx = Math.max(0, Math.min(364, p.doy - 1));
      daily[idx] = p.close;
      seen[idx] = 1;
    }
    let last = pts[0].close;
    for (let i = 0; i < 365; i++) {
      if (seen[i]) last = daily[i];
      else daily[i] = last;
    }
    for (let i = 1; i < 365; i++) {
      avgDailyLogRet[i] += Math.log(daily[i] / Math.max(daily[i - 1], 1e-9)) / validYears.length;
    }
  }

  const curve: number[] = [];
  let cum = 0;
  for (let i = 0; i < 365; i++) {
    cum += avgDailyLogRet[i];
    curve.push(Number(((Math.exp(cum) - 1) * 100).toFixed(2)));
  }
  return curve;
}

export function computeMonthlySeasonalityMatrix(
  byYear: Map<number, DailyClosePoint[]>,
  years: number[],
  horizonYears: number
): SeasonalityMonthlyMatrix {
  const selectedYears = years.slice(-horizonYears).reverse();
  const monthBuckets: number[][] = Array.from({ length: 12 }, () => []);
  const rows: MonthlyMatrixYearRow[] = [];

  for (const yr of selectedYears) {
    const pts = byYear.get(yr) ?? [];
    if (pts.length < 15) continue;
    const monthRets: Array<number | null> = new Array(12).fill(null);

    for (let m = 1; m <= 12; m++) {
      const mPts = pts.filter((p) => p.month === m);
      if (mPts.length < 2) continue;
      const ret = Number((((mPts[mPts.length - 1].close / mPts[0].close) - 1) * 100).toFixed(2));
      monthRets[m - 1] = ret;
      monthBuckets[m - 1].push(ret);
    }

    const annualReturnPct = Number(
      (((pts[pts.length - 1].close / pts[0].close) - 1) * 100).toFixed(2)
    );
    rows.push({ year: yr, months: monthRets, annualReturnPct });
  }

  const months: MonthlyMatrixSummary[] = MONTH_NAMES.map((label, idx) => {
    const vals = monthBuckets[idx];
    const n = vals.length;
    const sorted = [...vals].sort((a, b) => a - b);
    const wins = vals.filter((v) => v > 0).length;
    const avg = n > 0 ? vals.reduce((s, v) => s + v, 0) / n : 0;
    const med =
      n === 0
        ? 0
        : n % 2 === 1
        ? sorted[Math.floor(n / 2)]
        : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
    return {
      month: idx + 1,
      label,
      winRatePct: n > 0 ? Number(((wins / n) * 100).toFixed(1)) : 0,
      avgReturnPct: Number(avg.toFixed(2)),
      medianReturnPct: Number(med.toFixed(2)),
      sampleYears: n,
    };
  });

  return { horizonYears, months, rows };
}

export function computeLocalSeasonality(
  symbol: string,
  startDoy = 319,
  endDoy = 365,
  horizonYears = 20,
  customSeries?: DailyClosePoint[] | null
): SeasonalityResult {
  const series = customSeries && customSeries.length > 60 ? customSeries : generate30YearSeries(symbol);
  const byYear = new Map<number, DailyClosePoint[]>();
  for (const pt of series) {
    const arr = byYear.get(pt.year) ?? [];
    arr.push(pt);
    byYear.set(pt.year, arr);
  }
  const years = Array.from(byYear.keys()).sort((a, b) => a - b);

  const c10 = computeDetrendedCurve(byYear, years, 10);
  const c20 = computeDetrendedCurve(byYear, years, 20);
  const c30 = computeDetrendedCurve(byYear, years, 30);
  const dailyAvg = computeDailyAverageCurve(byYear, years, horizonYears);
  const monthlyMatrix = computeMonthlySeasonalityMatrix(byYear, years, horizonYears);

  // Build Current Year (latest year) normalized YTD trajectory (%) for live overlay comparison
  const latestYear = years[years.length - 1];
  const latestPts = byYear.get(latestYear) ?? [];
  const currentYearMap = new Map<number, number>();
  if (latestPts.length > 0) {
    const startPx = latestPts[0].close;
    let maxDoy = 0;
    const rawByDoy = new Map<number, number>();
    for (const pt of latestPts) {
      rawByDoy.set(pt.doy, Number((((pt.close / startPx) - 1) * 100).toFixed(2)));
      if (pt.doy > maxDoy) maxDoy = pt.doy;
    }
    let lastVal = 0;
    for (let d = 1; d <= maxDoy; d++) {
      if (rawByDoy.has(d)) lastVal = rawByDoy.get(d)!;
      currentYearMap.set(d, lastVal);
    }
  }

  const curves: SeasonalPoint[] = [];
  for (let d = 1; d <= 365; d++) {
    const info = doyToLabel(d);
    curves.push({
      day_of_year: d,
      date_label: info.label,
      month: info.month,
      day: info.day,
      curve_10y: c10[d - 1],
      curve_20y: c20[d - 1],
      curve_30y: c30[d - 1],
      daily_avg: dailyAvg[d - 1],
      current_year: currentYearMap.has(d) ? currentYearMap.get(d)! : null,
    });
  }

  const sDoy = Math.max(1, Math.min(365, Math.round(startDoy)));
  const eDoy = Math.max(1, Math.min(365, Math.round(endDoy)));
  const wraps = eDoy < sDoy;

  const breakdown: SeasonalYearBreakdown[] = [];
  const targetYears = years.slice(-(horizonYears + 1));

  for (const yr of targetYears) {
    let win: DailyClosePoint[];
    if (!wraps) {
      win = (byYear.get(yr) ?? []).filter((p) => p.doy >= sDoy && p.doy <= eDoy);
    } else {
      const p1 = (byYear.get(yr) ?? []).filter((p) => p.doy >= sDoy);
      const p2 = (byYear.get(yr + 1) ?? []).filter((p) => p.doy <= eDoy);
      win = [...p1, ...p2];
    }
    if (win.length < 3) continue;

    const startPx = win[0].close;
    const endPx = win[win.length - 1].close;
    const retPct = ((endPx / startPx) - 1) * 100;

    let peak = startPx;
    let maxDd = 0;
    for (const pt of win) {
      if (pt.close > peak) peak = pt.close;
      const dd = ((pt.close / peak) - 1) * 100;
      if (dd < maxDd) maxDd = dd;
    }

    breakdown.push({
      year: yr,
      start_date: win[0].date,
      end_date: win[win.length - 1].date,
      return_pct: Number(retPct.toFixed(2)),
      max_drawdown_pct: Number(maxDd.toFixed(2)),
      profitable: retPct > 0,
    });
  }

  const trimmed = breakdown.slice(-horizonYears).reverse();
  const n = trimmed.length;
  const rets = trimmed.map((b) => b.return_pct);
  const dds = trimmed.map((b) => b.max_drawdown_pct);
  const sortedRets = [...rets].sort((a, b) => a - b);
  const wins = rets.filter((r) => r > 0).length;

  return {
    symbol: symbol.toUpperCase(),
    source: customSeries ? "Imported Local CSV" : "Local 30Y Quant Engine",
    available_years: years.length,
    curves,
    monthly_matrix: monthlyMatrix,
    selected_window: {
      start_label: doyToLabel(sDoy).label,
      end_label: doyToLabel(eDoy).label,
      start_day_of_year: sDoy,
      end_day_of_year: eDoy,
      horizon_years: horizonYears,
      sample_years: n,
      win_rate_pct: n > 0 ? Number(((wins / n) * 100).toFixed(1)) : 0,
      avg_return_pct: n > 0 ? Number((rets.reduce((a, b) => a + b, 0) / n).toFixed(2)) : 0,
      median_return_pct: n > 0 ? sortedRets[Math.floor(n / 2)] : 0,
      avg_max_drawdown_pct: n > 0 ? Number((dds.reduce((a, b) => a + b, 0) / n).toFixed(2)) : 0,
      worst_max_drawdown_pct: n > 0 ? Math.min(...dds) : 0,
      yearly_breakdown: trimmed,
    },
  };
}
