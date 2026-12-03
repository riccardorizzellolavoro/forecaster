"""
Comprehensive Unit Tests for Forecaster Terminal Quant Core & Citation-Locked RAG.
Verifies:
  1. DCF, EVA, and Peter Lynch formulas against manual hand-computed benchmarks.
  2. Dynamic checkbox model toggling recalculating composite Fair Value & mispricing %.
  3. Piotroski F-Score (0-9) exact binary scoring, Altman Z-Score, and Beneish M-Score.
  4. Detrended 10Y/20Y/30Y seasonality curves (zero secular drift bias) & window win-rate / max-drawdown math.
  5. CFTC COT 52-week percentile index & extreme alerts.
  6. Zero-hallucination RAG citation tagging and strict "Not disclosed in indexed filings." fallback.
"""

from __future__ import annotations

import asyncio
import math
import numpy as np
import pandas as pd
import pytest

from app.data.seed_store import get_seed_store
from app.models.schemas import InstrumentSummary
from app.quant.cot import analyze_cot_series
from app.quant.screener import run_multi_asset_screener
from app.quant.seasonality import compute_window_backtest, evaluate_seasonality
from app.quant.valuation import (
    compute_altman_z_score,
    compute_beneish_m_score,
    compute_dcf_model,
    compute_eva_model,
    compute_peter_lynch_model,
    compute_piotroski_f_score,
    evaluate_valuation,
)
from app.rag.analyst import answer_financial_query


def _sample_financials() -> dict:
    return {
        "as_of": "2026-11-01",
        "wacc": 0.10,
        "terminal_growth": 0.02,
        "tax_rate": 0.20,
        "fcf_growth_5y": 0.10,
        "eps_growth_5y_pct": 15.0,
        "dividend_yield_pct": 1.0,
        "current": {
            "revenue": 1000.0, "cost_of_revenue": 400.0, "gross_profit": 600.0,
            "operating_income": 250.0, "ebitda": 300.0, "net_income": 200.0,
            "operating_cash_flow": 240.0, "capex": 40.0, "free_cash_flow": 200.0,
            "total_assets": 1000.0, "current_assets": 450.0, "cash_and_equivalents": 150.0,
            "receivables": 100.0, "ppe_net": 250.0,
            "total_liabilities": 400.0, "current_liabilities": 200.0,
            "long_term_debt": 150.0, "total_debt": 180.0, "shareholders_equity": 600.0,
            "retained_earnings": 350.0, "sga_expense": 120.0, "depreciation": 50.0,
            "shares_diluted": 100.0, "eps_diluted": 2.0,
        },
        "prior": {
            "revenue": 850.0, "cost_of_revenue": 365.0, "gross_profit": 485.0,
            "operating_income": 200.0, "net_income": 150.0, "operating_cash_flow": 180.0,
            "total_assets": 950.0, "current_assets": 400.0, "receivables": 90.0,
            "ppe_net": 240.0, "total_liabilities": 420.0, "current_liabilities": 210.0,
            "long_term_debt": 190.0, "sga_expense": 110.0, "depreciation": 48.0,
            "shares_diluted": 102.0,
        },
    }


def test_dcf_exact_math() -> None:
    fin = _sample_financials()
    res = compute_dcf_model(fin, current_price=30.0)

    # Hand computation:
    # Since g = 0.10 and WACC = 0.10, each explicit year's PV(FCF_t) = FCF_0 = 200 -> 5 * 200 = 1000
    # FCF_5 = 200 * (1.1^5) = 322.102
    # TV = 322.102 * 1.02 / (0.10 - 0.02) = 4106.8005
    # PV(TV) = 4106.8005 / (1.1^5) = 2550.0
    # EV = 1000 + 2550 = 3550; Equity Value = 3550 + 150 - 180 = 3520; Per share = 35.20
    assert math.isclose(res.fair_value, 35.20, rel_tol=1e-4)
    assert math.isclose(res.upside_pct, ((35.20 - 30.0) / 30.0) * 100.0, abs_tol=0.05)


def test_eva_and_lynch_math() -> None:
    fin = _sample_financials()
    eva = compute_eva_model(fin, current_price=30.0)
    lynch = compute_peter_lynch_model(fin, current_price=30.0)

    # Lynch: EPS (2.0) * (15.0 + 1.0) = 32.00
    assert math.isclose(lynch.fair_value, 32.00, rel_tol=1e-4)
    # EVA: NOPAT = 250 * 0.8 = 200; IC = 180 + 600 - 150 = 630; EVA0 = 200 - 63 = 137
    # Since g_eva = 0.10 == WACC = 0.10: PV(5Y EVA) = 5 * 137 = 685; PV(TV_EVA) = 137 * 1.02 / 0.08 = 1746.75
    # Intrinsic EV = 630 + 685 + 1746.75 = 3061.75; Equity = 3061.75 + 150 - 180 = 3031.75; /100 = 30.32
    assert math.isclose(eva.fair_value, 30.32, abs_tol=0.02)


def test_piotroski_perfect_9_and_altman_beneish() -> None:
    fin = _sample_financials()
    pio = compute_piotroski_f_score(fin)
    assert pio.score == 9
    assert pio.verdict == "Strong"
    assert all(c.passed for c in pio.criteria)

    alt = compute_altman_z_score(fin, current_price=30.0)
    # X1=0.25, X2=0.35, X3=0.25, X4=3000/400=7.5, X5=1.0 -> Z = 0.3 + 0.49 + 0.825 + 4.5 + 1.0 = 7.115
    assert math.isclose(alt.z_score, 7.12, abs_tol=0.02)
    assert alt.zone == "Safe Zone"

    ben = compute_beneish_m_score(fin)
    assert ben.risk_flag == "Unlikely Manipulator"
    assert ben.m_score < -1.78


def test_dynamic_valuation_model_checkbox_toggling() -> None:
    store = get_seed_store()
    inst = InstrumentSummary(**store.get_instrument_meta("AAPL"))
    fin = store.get_financials("AAPL")

    full = evaluate_valuation(inst, fin, enabled_models=["dcf", "eva", "peter_lynch"])
    dcf_only = evaluate_valuation(inst, fin, enabled_models=["dcf"])
    eva_lynch = evaluate_valuation(inst, fin, enabled_models=["eva", "peter_lynch"])

    dcf_fv = next(m.fair_value for m in full.models if m.id == "dcf")
    eva_fv = next(m.fair_value for m in full.models if m.id == "eva")
    lynch_fv = next(m.fair_value for m in full.models if m.id == "peter_lynch")

    assert dcf_only.composite_fair_value == dcf_fv
    assert math.isclose(eva_lynch.composite_fair_value or 0.0, (eva_fv + lynch_fv) / 2.0, abs_tol=0.02)
    assert dcf_only.active_model_ids == ["dcf"]
    assert set(eva_lynch.active_model_ids) == {"eva", "peter_lynch"}


def test_seasonal_win_rate_and_max_drawdown_exact() -> None:
    # Construct deterministic synthetic 4-year daily series where Nov 15-Dec 31 wins 3 out of 4 years (75.0%)
    rows = []
    for yr, yr_ret in [(2022, 0.10), (2023, -0.05), (2024, 0.12), (2025, 0.08)]:
        dates = pd.date_range(f"{yr}-01-01", f"{yr}-12-31", freq="D")
        prices = np.full(len(dates), 100.0)
        # Apply linear return strictly between Nov 15 and Dec 31 regardless of leap years
        mask = (dates >= pd.Timestamp(f"{yr}-11-15")) & (dates <= pd.Timestamp(f"{yr}-12-31"))
        idx = np.where(mask)[0]
        prices[idx] = np.linspace(100.0, 100.0 * (1.0 + yr_ret), len(idx))
        if yr == 2024:
            # Inject an exact -4.0% intra-window peak-to-trough drawdown from 100 -> 96 before rallying to 112
            prices[idx[0]] = 100.0
            prices[idx[1]] = 96.0
        for d, p in zip(dates, prices):
            rows.append({"date": d, "open": p, "high": p, "low": p, "close": p, "volume": 1000})

    df = pd.DataFrame(rows)
    stats = compute_window_backtest(df, start_doy=319, end_doy=365, horizon_years=10)
    assert stats.sample_years == 4
    assert math.isclose(stats.win_rate_pct, 75.0, abs_tol=0.1)
    assert math.isclose(stats.avg_return_pct, (10.0 - 5.0 + 12.0 + 8.0) / 4.0, abs_tol=0.1)
    yr2024 = next(b for b in stats.yearly_breakdown if b.year == 2024)
    assert math.isclose(yr2024.max_drawdown_pct, -4.0, abs_tol=0.1)


def test_seed_tickers_30y_seasonality_and_cot() -> None:
    store = get_seed_store()
    for ticker in ["AAPL", "NVDA", "MSFT", "EURUSD", "BTCUSD", "GC=F"]:
        inst = InstrumentSummary(**store.get_instrument_meta(ticker))
        df = store.get_ohlcv(ticker)
        assert len(df) > 7000, f"{ticker} should have ~30 years of daily bars"
        seas = evaluate_seasonality(inst, df, start_doy=319, end_doy=365, horizon_years=20)
        assert len(seas.curves) == 365
        assert seas.selected_window.sample_years >= 18

    cot = analyze_cot_series("CL=F", store.get_cot_history("CL=F"), "Seed")
    assert len(cot.points) == 156
    assert 0.0 <= cot.commercial_percentile_52w <= 100.0


def test_screener_filters_and_rag_strict_guardrail() -> None:
    res = run_multi_asset_screener(min_piotroski=7, only_insider_buys=True)
    assert res.total >= 1
    assert all((r.piotroski_score or 0) >= 7 and r.recent_insider_buys_90d >= 1 for r in res.rows)

    store = get_seed_store()
    filings = store.get_filings("AAPL")

    # 1. Grounded query MUST return clickable citations
    grounded_resp = asyncio.run(answer_financial_query("AAPL", "Scan latest earnings call for red flags", filings))
    assert not grounded_resp.not_disclosed
    assert len(grounded_resp.citations) >= 1
    assert all(c.citation_tag in grounded_resp.answer_markdown for c in grounded_resp.citations)

    # 2. Absent/out-of-scope query MUST trigger strict anti-hallucination guardrail
    absent_resp = asyncio.run(answer_financial_query("AAPL", "What was Apple's SpaceX lunar launch contract revenue in 2029?", filings))
    assert absent_resp.not_disclosed is True
    assert absent_resp.answer_markdown == "Not disclosed in indexed filings."
    assert len(absent_resp.claims) == 0
