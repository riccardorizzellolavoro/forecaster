"""
Multi-Asset Quantitative Screener Engine.
Combines fundamental valuation upside, Piotroski F-Score, Altman Z-Score, upcoming 30-day
seasonal win rate (Dec 03 -> Jan 02), recent 90-day insider buying, and CFTC COT extreme signals.
"""

from __future__ import annotations

from app.data.seed_store import COT_CONTRACTS, get_seed_store
from app.models.schemas import InstrumentSummary, ScreenerResponse, ScreenerRow
from app.quant.cot import analyze_cot_series
from app.quant.seasonality import compute_window_backtest
from app.quant.valuation import evaluate_valuation


def run_multi_asset_screener(
    min_upside: float | None = None,
    min_piotroski: int | None = None,
    min_seasonal_win_rate: float | None = None,
    only_insider_buys: bool = False,
    asset_class: str = "all",
    search: str = "",
    sort_by: str = "upside_pct",
    sort_dir: str = "desc",
) -> ScreenerResponse:
    store = get_seed_store()

    # Precompute latest COT signal per contract
    cot_signals: dict[str, str] = {}
    for code in COT_CONTRACTS:
        s = analyze_cot_series(code, store.get_cot_history(code), "CFTC Seed")
        cot_signals[code] = s.signal

    all_trades = store.get_smart_money_trades()
    rows: list[ScreenerRow] = []

    for ticker in store.list_tickers():
        meta = store.get_instrument_meta(ticker)
        inst = InstrumentSummary(**meta)

        if asset_class != "all" and inst.asset_class != asset_class:
            continue
        if search:
            q = search.lower()
            if q not in inst.ticker.lower() and q not in inst.name.lower() and q not in inst.sector.lower():
                continue

        fin = store.get_financials(ticker)
        val = evaluate_valuation(inst, fin)
        df = store.get_ohlcv(ticker)
        # Upcoming 30-day window from Dec 3 (DOY 337) -> Jan 2 (DOY 2)
        seasonal_30d = compute_window_backtest(df, start_doy=337, end_doy=2, horizon_years=20)

        insider_buys = [
            tr for tr in all_trades
            if tr["ticker"] == ticker and tr["transaction_type"] == "BUY"
        ]
        buy_count = len(insider_buys)
        buy_val = round(sum(tr["value_usd"] for tr in insider_buys), 2)

        upside = val.mispricing_pct
        piotroski = val.piotroski.score if val.piotroski else None
        altman_z = val.altman.z_score if val.altman else None

        # Apply server-side filters
        if min_upside is not None:
            if upside is None or upside < min_upside:
                continue
        if min_piotroski is not None:
            if piotroski is None or piotroski < min_piotroski:
                continue
        if min_seasonal_win_rate is not None:
            if seasonal_30d.win_rate_pct < min_seasonal_win_rate:
                continue
        if only_insider_buys and buy_count == 0:
            continue

        rows.append(
            ScreenerRow(
                ticker=inst.ticker,
                name=inst.name,
                asset_class=inst.asset_class,
                sector=inst.sector,
                price=inst.price,
                change_1d_pct=inst.change_1d_pct,
                fair_value=val.composite_fair_value,
                upside_pct=upside,
                piotroski_score=piotroski,
                altman_z=altman_z,
                upcoming_30d_win_rate=seasonal_30d.win_rate_pct,
                upcoming_30d_avg_return=seasonal_30d.avg_return_pct,
                recent_insider_buys_90d=buy_count,
                recent_insider_buy_value_usd=buy_val,
                cot_signal=cot_signals.get(inst.cot_contract or "", None),
            )
        )

    reverse = sort_dir.lower() != "asc"

    def sort_key(r: ScreenerRow) -> float:
        val_attr = getattr(r, sort_by, None)
        if val_attr is None:
            return -1e12 if reverse else 1e12
        return float(val_attr)

    if sort_by in {
        "price", "change_1d_pct", "upside_pct", "piotroski_score", "altman_z",
        "upcoming_30d_win_rate", "upcoming_30d_avg_return", "recent_insider_buys_90d",
        "recent_insider_buy_value_usd",
    }:
        rows.sort(key=sort_key, reverse=reverse)

    return ScreenerResponse(
        total=len(rows),
        filters_applied={
            "min_upside": min_upside,
            "min_piotroski": min_piotroski,
            "min_seasonal_win_rate": min_seasonal_win_rate,
            "only_insider_buys": only_insider_buys,
            "asset_class": asset_class,
            "search": search,
        },
        rows=rows,
    )
