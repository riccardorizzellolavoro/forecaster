"""
Detrended 10Y / 20Y / 30Y Seasonality & Quant Cycle Backtest Engine.
Computes drift-removed annualized seasonal curves across calendar days 1..365 and
executes exact historical date-window backtests (win rate %, average/median return,
max drawdown, Sharpe proxy, and year-by-year breakdown).
"""

from __future__ import annotations

from datetime import date, timedelta
import numpy as np
import pandas as pd

from app.models.schemas import (
    InstrumentSummary,
    SeasonalPoint,
    SeasonalityResponse,
    SeasonalWindowStats,
    SeasonalYearBreakdown,
)

# Non-leap reference calendar year (2025) for canonical day-of-year labels (1..365)
_REF_JAN1 = date(2025, 1, 1)
_MONTH_START_DOY = np.array([0, 0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334], dtype=np.int32)


def _calendar_doy(dt_series: pd.Series) -> pd.Series:
    """Maps calendar dates onto non-leap 1..365 day-of-year so Nov 15 is always 319 and Dec 31 is 365."""
    months = dt_series.dt.month.to_numpy(dtype=np.int32)
    days = np.minimum(dt_series.dt.day.to_numpy(dtype=np.int32), 31)
    # Map Feb 29 -> Feb 28 (DOY 59)
    days = np.where((months == 2) & (days == 29), 28, days)
    return pd.Series(_MONTH_START_DOY[months] + days, index=dt_series.index)


def doy_to_label(doy: int) -> tuple[str, int, int]:
    clamped = max(1, min(365, int(doy)))
    dt = _REF_JAN1 + timedelta(days=clamped - 1)
    return dt.strftime("%b %d"), dt.month, dt.day


def _compute_detrended_curve(df: pd.DataFrame, horizon_years: int) -> np.ndarray:
    """
    Computes a 365-day detrended cumulative seasonal return curve (%) averaged over the last
    `horizon_years` complete/substantial calendar years.
    Detrending removes each year's secular drift (mean daily log return) before averaging,
    isolating pure intra-year seasonal cycles.
    """
    work = df[["date", "close"]].copy()
    work["year"] = work["date"].dt.year
    work["doy"] = _calendar_doy(work["date"])

    # Keep years with at least 180 trading days so partial stub years don't distort cycles
    counts = work.groupby("year")["close"].count()
    valid_years = sorted(counts[counts >= 180].index.tolist())
    selected_years = valid_years[-horizon_years:]

    daily_detrended_matrix = []
    full_days = np.arange(1, 366)

    for yr in selected_years:
        sub = work[work["year"] == yr].sort_values("doy")
        s = sub.groupby("doy")["close"].last().reindex(full_days).ffill().bfill()
        log_p = np.log(s.to_numpy(dtype=np.float64))
        log_rets = np.diff(log_p, prepend=log_p[0])
        # Remove secular linear drift of that calendar year
        mean_ret = np.mean(log_rets[1:])
        detrended_rets = np.zeros_like(log_rets)
        detrended_rets[1:] = log_rets[1:] - mean_ret
        daily_detrended_matrix.append(detrended_rets)

    if not daily_detrended_matrix:
        return np.zeros(365, dtype=np.float64)

    avg_daily_detrended = np.mean(np.vstack(daily_detrended_matrix), axis=0)
    cum_log = np.cumsum(avg_daily_detrended)
    # Express as cumulative % swing from Jan 1 baseline (0.0%)
    curve_pct = (np.exp(cum_log) - 1.0) * 100.0
    return np.round(curve_pct, 3)


def compute_window_backtest(
    df: pd.DataFrame,
    start_doy: int,
    end_doy: int,
    horizon_years: int = 20,
) -> SeasonalWindowStats:
    """
    Backtests holding the asset across [start_doy, end_doy] in each year of the lookback horizon.
    Supports both intra-year windows (e.g., Nov 15 [319] -> Dec 31 [365]) and cross-year wrap
    windows (e.g., Dec 03 [337] -> Jan 02 [2]).
    """
    start_doy = max(1, min(365, int(start_doy)))
    end_doy = max(1, min(365, int(end_doy)))
    wraps_year = end_doy < start_doy

    work = df[["date", "close"]].sort_values("date").copy()
    work["year"] = work["date"].dt.year
    work["doy"] = _calendar_doy(work["date"])

    all_years = sorted(work["year"].unique().tolist())
    # Exclude incomplete trailing year if window hasn't elapsed yet in the last year
    max_date = work["date"].max()
    last_year = int(max_date.year)
    last_doy = int(work["doy"].iloc[-1])

    candidate_years = []
    for yr in all_years:
        if wraps_year:
            if (yr + 1) in all_years:
                if yr + 1 == last_year and last_doy < end_doy:
                    continue
                candidate_years.append(yr)
        else:
            if yr == last_year and last_doy < end_doy - 2:
                continue
            candidate_years.append(yr)

    target_years = candidate_years[-horizon_years:]
    breakdown: list[SeasonalYearBreakdown] = []

    for yr in target_years:
        if not wraps_year:
            window_df = work[(work["year"] == yr) & (work["doy"] >= start_doy) & (work["doy"] <= end_doy)]
        else:
            part1 = work[(work["year"] == yr) & (work["doy"] >= start_doy)]
            part2 = work[(work["year"] == yr + 1) & (work["doy"] <= end_doy)]
            window_df = pd.concat([part1, part2], ignore_index=True)

        if len(window_df) < 2:
            continue

        prices = window_df["close"].to_numpy(dtype=np.float64)
        start_px = float(prices[0])
        end_px = float(prices[-1])
        ret_pct = ((end_px / start_px) - 1.0) * 100.0

        running_peak = np.maximum.accumulate(prices)
        drawdowns = ((prices / running_peak) - 1.0) * 100.0
        max_dd = float(np.min(drawdowns))

        breakdown.append(
            SeasonalYearBreakdown(
                year=int(yr),
                start_date=window_df["date"].iloc[0].strftime("%Y-%m-%d"),
                end_date=window_df["date"].iloc[-1].strftime("%Y-%m-%d"),
                start_price=round(start_px, 4 if start_px < 10 else 2),
                end_price=round(end_px, 4 if end_px < 10 else 2),
                return_pct=round(ret_pct, 2),
                max_drawdown_pct=round(max_dd, 2),
                profitable=ret_pct > 0.0,
            )
        )

    start_label, _, _ = doy_to_label(start_doy)
    end_label, _, _ = doy_to_label(end_doy)
    span_days = (end_doy - start_doy + 1) if not wraps_year else ((365 - start_doy) + end_doy + 1)
    span_days = max(span_days, 1)

    if not breakdown:
        return SeasonalWindowStats(
            start_label=start_label,
            end_label=end_label,
            start_day_of_year=start_doy,
            end_day_of_year=end_doy,
            horizon_years=horizon_years,
            sample_years=0,
            win_rate_pct=0.0,
            avg_return_pct=0.0,
            median_return_pct=0.0,
            best_return_pct=0.0,
            worst_return_pct=0.0,
            avg_max_drawdown_pct=0.0,
            worst_max_drawdown_pct=0.0,
            annualized_return_pct=0.0,
            sharpe_proxy=0.0,
            yearly_breakdown=[],
        )

    rets = np.array([b.return_pct for b in breakdown], dtype=np.float64)
    dds = np.array([b.max_drawdown_pct for b in breakdown], dtype=np.float64)
    wins = int(np.sum(rets > 0.0))
    win_rate = (wins / len(rets)) * 100.0
    avg_ret = float(np.mean(rets))
    med_ret = float(np.median(rets))
    std_ret = float(np.std(rets, ddof=1)) if len(rets) > 1 else 0.0
    sharpe = (avg_ret / std_ret) if std_ret > 1e-6 else 0.0

    # Annualize average simple return over window length
    ann_base = max(1.0 + avg_ret / 100.0, 0.05)
    annualized = ((ann_base ** (365.0 / span_days)) - 1.0) * 100.0

    return SeasonalWindowStats(
        start_label=start_label,
        end_label=end_label,
        start_day_of_year=start_doy,
        end_day_of_year=end_doy,
        horizon_years=horizon_years,
        sample_years=len(breakdown),
        win_rate_pct=round(win_rate, 1),
        avg_return_pct=round(avg_ret, 2),
        median_return_pct=round(med_ret, 2),
        best_return_pct=round(float(np.max(rets)), 2),
        worst_return_pct=round(float(np.min(rets)), 2),
        avg_max_drawdown_pct=round(float(np.mean(dds)), 2),
        worst_max_drawdown_pct=round(float(np.min(dds)), 2),
        annualized_return_pct=round(min(max(annualized, -99.0), 500.0), 1),
        sharpe_proxy=round(sharpe, 2),
        yearly_breakdown=list(reversed(breakdown)),
    )


def evaluate_seasonality(
    instrument: InstrumentSummary,
    df: pd.DataFrame,
    start_doy: int = 319,  # Nov 15
    end_doy: int = 365,    # Dec 31
    horizon_years: int = 20,
) -> SeasonalityResponse:
    curve_10 = _compute_detrended_curve(df, 10)
    curve_20 = _compute_detrended_curve(df, 20)
    curve_30 = _compute_detrended_curve(df, 30)

    points: list[SeasonalPoint] = []
    for d in range(1, 366):
        lbl, m, day_num = doy_to_label(d)
        points.append(
            SeasonalPoint(
                day_of_year=d,
                date_label=lbl,
                month=m,
                day=day_num,
                curve_10y=float(curve_10[d - 1]),
                curve_20y=float(curve_20[d - 1]),
                curve_30y=float(curve_30[d - 1]),
            )
        )

    available_years = int(df["date"].dt.year.nunique())
    window_stats = compute_window_backtest(df, start_doy=start_doy, end_doy=end_doy, horizon_years=horizon_years)

    return SeasonalityResponse(
        instrument=instrument,
        available_years=available_years,
        methodology=(
            "Per-year daily log returns are mean-centered to remove secular trend drift, "
            "averaged across 10/20/30-year lookbacks, and compounded into normalized % seasonal swings. "
            "Date-window stats are backtested on unadjusted historical market closes."
        ),
        curves=points,
        selected_window=window_stats,
    )
