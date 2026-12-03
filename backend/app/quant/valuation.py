"""
Deterministic Multi-Model Valuation & Accounting Quality Engine.
Implements transparent, auditable formulas for:
  - Discounted Cash Flow (2-Stage DCF)
  - Economic Value Added (EVA)
  - Peter Lynch Fair Value (PEG=1 Growth + Yield)
  - Piotroski F-Score (0-9)
  - Altman Z-Score
  - Beneish M-Score
"""

from __future__ import annotations

from typing import Any
from app.models.schemas import (
    AltmanResult,
    BeneishResult,
    FormulaStep,
    InstrumentSummary,
    PiotroskiCriterion,
    PiotroskiResult,
    ValuationModelResult,
    ValuationResponse,
)


def compute_dcf_model(fin: dict[str, Any], current_price: float) -> ValuationModelResult:
    c = fin["current"]
    fcf0 = float(c["free_cash_flow"])
    g = float(fin["fcf_growth_5y"])
    wacc = float(fin["wacc"])
    g_term = float(fin["terminal_growth"])
    cash = float(c["cash_and_equivalents"])
    debt = float(c["total_debt"])
    shares = float(c["shares_diluted"])

    if wacc <= g_term:
        raise ValueError("WACC must strictly exceed terminal growth rate for Gordon Growth DCF.")

    pv_explicit = 0.0
    fcf_t = fcf0
    for yr in range(1, 6):
        fcf_t = fcf_t * (1.0 + g)
        pv_explicit += fcf_t / ((1.0 + wacc) ** yr)

    fcf_yr5 = fcf_t
    terminal_value = fcf_yr5 * (1.0 + g_term) / (wacc - g_term)
    pv_terminal = terminal_value / ((1.0 + wacc) ** 5)

    enterprise_value = pv_explicit + pv_terminal
    equity_value = enterprise_value + cash - debt
    fair_value = max(equity_value / shares, 0.01)
    upside_pct = ((fair_value - current_price) / current_price) * 100.0

    return ValuationModelResult(
        id="dcf",
        name="Discounted Cash Flow (2-Stage DCF)",
        fair_value=round(fair_value, 2),
        upside_pct=round(upside_pct, 2),
        enabled=True,
        formula_latex="FV_{DCF} = \\frac{\\sum_{t=1}^{5} \\frac{FCF_0(1+g)^t}{(1+WACC)^t} + \\frac{FCF_5(1+g_T)}{(WACC - g_T)(1+WACC)^5} + Cash - Debt}{Shares}",
        summary="Projects 5-year Free Cash Flow compounded at explicit CAGR plus Gordon Growth terminal value discounted at WACC.",
        inputs={
            "Base FCF ($M)": round(fcf0, 1),
            "5Y FCF CAGR (%)": round(g * 100, 2),
            "WACC (%)": round(wacc * 100, 2),
            "Terminal Growth (%)": round(g_term * 100, 2),
            "Net Cash ($M)": round(cash - debt, 1),
            "Diluted Shares (M)": round(shares, 1),
        },
        steps=[
            FormulaStep(label="PV of Explicit 5Y FCFs", expression="Σ FCF₀·(1+g)^t / (1+WACC)^t", value=f"${pv_explicit:,.0f}M"),
            FormulaStep(label="Terminal Value (Year 5)", expression="FCF₅·(1+g_T) / (WACC - g_T)", value=f"${terminal_value:,.0f}M"),
            FormulaStep(label="PV of Terminal Value", expression="TV / (1+WACC)^5", value=f"${pv_terminal:,.0f}M"),
            FormulaStep(label="Intrinsic Equity Value", expression="EV + Cash - Total Debt", value=f"${equity_value:,.0f}M"),
            FormulaStep(label="Intrinsic Value / Share", expression="Equity Value / Diluted Shares", value=f"${fair_value:,.2f}"),
        ],
    )


def compute_eva_model(fin: dict[str, Any], current_price: float) -> ValuationModelResult:
    c = fin["current"]
    ebit = float(c["operating_income"])
    tax = float(fin["tax_rate"])
    wacc = float(fin["wacc"])
    g_term = float(fin["terminal_growth"])
    g_eva = min(float(fin["fcf_growth_5y"]), 0.18)
    debt = float(c["total_debt"])
    equity = float(c["shareholders_equity"])
    cash = float(c["cash_and_equivalents"])
    shares = float(c["shares_diluted"])

    nopat = ebit * (1.0 - tax)
    invested_capital = max(debt + equity - cash, equity * 0.65, 1.0)
    roic = nopat / invested_capital
    eva0 = nopat - (wacc * invested_capital)

    pv_eva_explicit = 0.0
    eva_t = eva0
    for yr in range(1, 6):
        eva_t = eva_t * (1.0 + g_eva)
        pv_eva_explicit += eva_t / ((1.0 + wacc) ** yr)

    tv_eva = eva_t * (1.0 + g_term) / (wacc - g_term)
    pv_eva_terminal = tv_eva / ((1.0 + wacc) ** 5)

    intrinsic_ev = invested_capital + pv_eva_explicit + pv_eva_terminal
    equity_value = intrinsic_ev + cash - debt
    fair_value = max(equity_value / shares, 0.01)
    upside_pct = ((fair_value - current_price) / current_price) * 100.0

    return ValuationModelResult(
        id="eva",
        name="Economic Value Added (EVA)",
        fair_value=round(fair_value, 2),
        upside_pct=round(upside_pct, 2),
        enabled=True,
        formula_latex="FV_{EVA} = \\frac{IC_0 + \\sum_{t=1}^{5} \\frac{EVA_t}{(1+WACC)^t} + PV(TV_{EVA}) + Cash - Debt}{Shares},\\; EVA_0 = NOPAT - WACC \\cdot IC_0",
        summary="Measures residual economic profit above the firm's cost of capital (ROIC - WACC spread) added to Invested Capital.",
        inputs={
            "NOPAT ($M)": round(nopat, 1),
            "Invested Capital ($M)": round(invested_capital, 1),
            "ROIC (%)": round(roic * 100, 2),
            "WACC (%)": round(wacc * 100, 2),
            "Base EVA ($M)": round(eva0, 1),
            "5Y EVA Growth (%)": round(g_eva * 100, 2),
        },
        steps=[
            FormulaStep(label="NOPAT", expression="Operating Income × (1 - Tax Rate)", value=f"${nopat:,.0f}M"),
            FormulaStep(label="Invested Capital (IC₀)", expression="Total Debt + Equity - Cash", value=f"${invested_capital:,.0f}M"),
            FormulaStep(label="Base Economic Profit (EVA₀)", expression="NOPAT - (WACC × IC₀)", value=f"${eva0:,.0f}M"),
            FormulaStep(label="PV of Future EVA Stream", expression="PV(5Y EVA) + PV(Terminal EVA)", value=f"${(pv_eva_explicit + pv_eva_terminal):,.0f}M"),
            FormulaStep(label="Intrinsic Value / Share", expression="(IC₀ + PV(EVA) + Cash - Debt) / Shares", value=f"${fair_value:,.2f}"),
        ],
    )


def compute_peter_lynch_model(fin: dict[str, Any], current_price: float) -> ValuationModelResult:
    c = fin["current"]
    eps = float(c["eps_diluted"])
    growth_pct = float(fin["eps_growth_5y_pct"])
    div_yield_pct = float(fin["dividend_yield_pct"])

    # Classic Peter Lynch PEG=1 fair multiple = (5Y EPS Growth % + Dividend Yield %)
    # Institutional safeguard: cap growth multiplier at 35x to avoid runaway hyper-growth extrapolation
    effective_multiple = min(growth_pct + div_yield_pct, 35.0)
    fair_value = max(eps * effective_multiple, 0.01)
    upside_pct = ((fair_value - current_price) / current_price) * 100.0
    peg_ratio = (current_price / eps) / max(growth_pct + div_yield_pct, 0.1)

    return ValuationModelResult(
        id="peter_lynch",
        name="Peter Lynch Fair Value",
        fair_value=round(fair_value, 2),
        upside_pct=round(upside_pct, 2),
        enabled=True,
        formula_latex="FV_{Lynch} = EPS_{TTM} \\times \\min(g_{5Y\\%} + DivYield_{\\%},\\, 35)",
        summary="Values the equity at a PEG ratio of 1.0x where fair P/E equals expected 5-year EPS growth plus dividend yield.",
        inputs={
            "Diluted EPS (TTM)": round(eps, 2),
            "5Y EPS CAGR (%)": round(growth_pct, 2),
            "Dividend Yield (%)": round(div_yield_pct, 2),
            "Fair P/E Multiple": round(effective_multiple, 2),
            "Current PEG Ratio": round(peg_ratio, 2),
        },
        steps=[
            FormulaStep(label="Trailing Diluted EPS", expression="Net Income / Diluted Shares", value=f"${eps:.2f}"),
            FormulaStep(label="Growth + Yield Factor", expression="5Y EPS CAGR % + Dividend Yield %", value=f"{effective_multiple:.2f}x"),
            FormulaStep(label="Implied Current PEG", expression="(Price / EPS) / (Growth + Yield)", value=f"{peg_ratio:.2f}x"),
            FormulaStep(label="Lynch Fair Value", expression="EPS × Fair P/E Multiple", value=f"${fair_value:,.2f}"),
        ],
    )


def compute_piotroski_f_score(fin: dict[str, Any]) -> PiotroskiResult:
    c = fin["current"]
    p = fin["prior"]

    roa_c = c["net_income"] / c["total_assets"]
    roa_p = p["net_income"] / p["total_assets"]
    cfo_c = c["operating_cash_flow"]
    cfo_ratio = cfo_c / c["total_assets"]

    lev_c = c["long_term_debt"] / c["total_assets"]
    lev_p = p["long_term_debt"] / p["total_assets"]

    cr_c = c["current_assets"] / c["current_liabilities"]
    cr_p = p["current_assets"] / p["current_liabilities"]

    gm_c = c["gross_profit"] / c["revenue"]
    gm_p = p["gross_profit"] / p["revenue"]

    at_c = c["revenue"] / c["total_assets"]
    at_p = p["revenue"] / p["total_assets"]

    criteria = [
        PiotroskiCriterion(
            code="F_ROA", category="Profitability", label="Positive Return on Assets",
            passed=roa_c > 0, current_value=f"{roa_c*100:.2f}%", prior_value=f"{roa_p*100:.2f}%",
            rule="Net Income / Total Assets > 0"
        ),
        PiotroskiCriterion(
            code="F_CFO", category="Profitability", label="Positive Operating Cash Flow",
            passed=cfo_c > 0, current_value=f"${cfo_c:,.0f}M", prior_value=f"${p['operating_cash_flow']:,.0f}M",
            rule="Operating Cash Flow > 0"
        ),
        PiotroskiCriterion(
            code="F_DROA", category="Profitability", label="Improving ROA (YoY)",
            passed=roa_c > roa_p, current_value=f"{roa_c*100:.2f}%", prior_value=f"{roa_p*100:.2f}%",
            rule="ROA(t) > ROA(t-1)"
        ),
        PiotroskiCriterion(
            code="F_ACCRUAL", category="Profitability", label="Cash Flow Exceeds Net Income",
            passed=cfo_ratio > roa_c, current_value=f"{cfo_ratio*100:.2f}%", prior_value=f"{roa_c*100:.2f}%",
            rule="CFO / Assets > ROA (Low Accruals)"
        ),
        PiotroskiCriterion(
            code="F_DLEVER", category="Leverage & Liquidity", label="Declining Long-Term Leverage",
            passed=lev_c < lev_p, current_value=f"{lev_c*100:.2f}%", prior_value=f"{lev_p*100:.2f}%",
            rule="LT Debt / Assets(t) < LT Debt / Assets(t-1)"
        ),
        PiotroskiCriterion(
            code="F_DLIQUID", category="Leverage & Liquidity", label="Improving Current Ratio",
            passed=cr_c > cr_p, current_value=f"{cr_c:.2f}x", prior_value=f"{cr_p:.2f}x",
            rule="Current Ratio(t) > Current Ratio(t-1)"
        ),
        PiotroskiCriterion(
            code="F_EQ_OFFER", category="Leverage & Liquidity", label="No Share Dilution",
            passed=c["shares_diluted"] <= p["shares_diluted"],
            current_value=f"{c['shares_diluted']:,.0f}M", prior_value=f"{p['shares_diluted']:,.0f}M",
            rule="Diluted Shares(t) ≤ Diluted Shares(t-1)"
        ),
        PiotroskiCriterion(
            code="F_DMARGIN", category="Operating Efficiency", label="Expanding Gross Margin",
            passed=gm_c > gm_p, current_value=f"{gm_c*100:.2f}%", prior_value=f"{gm_p*100:.2f}%",
            rule="Gross Margin(t) > Gross Margin(t-1)"
        ),
        PiotroskiCriterion(
            code="F_DTURN", category="Operating Efficiency", label="Improving Asset Turnover",
            passed=at_c > at_p, current_value=f"{at_c:.2f}x", prior_value=f"{at_p:.2f}x",
            rule="Revenue / Assets(t) > Revenue / Assets(t-1)"
        ),
    ]

    score = sum(1 for item in criteria if item.passed)
    verdict = "Strong" if score >= 7 else ("Moderate" if score >= 4 else "Weak")
    return PiotroskiResult(score=score, max_score=9, verdict=verdict, criteria=criteria)


def compute_altman_z_score(fin: dict[str, Any], current_price: float) -> AltmanResult:
    c = fin["current"]
    assets = float(c["total_assets"])
    mcap = current_price * float(c["shares_diluted"])  # USD millions

    x1 = (c["current_assets"] - c["current_liabilities"]) / assets
    x2 = c["retained_earnings"] / assets
    x3 = c["operating_income"] / assets
    x4 = mcap / c["total_liabilities"]
    x5 = c["revenue"] / assets

    z = 1.2 * x1 + 1.4 * x2 + 3.3 * x3 + 0.6 * x4 + 1.0 * x5
    zone = "Safe Zone" if z > 2.99 else ("Grey Zone" if z >= 1.81 else "Distress Zone")

    return AltmanResult(
        z_score=round(z, 2),
        zone=zone,  # type: ignore[arg-type]
        formula="Z = 1.2·X₁ + 1.4·X₂ + 3.3·X₃ + 0.6·X₄ + 1.0·X₅",
        components={
            "X1 (Working Cap / Assets)": round(x1, 4),
            "X2 (Retained Earn / Assets)": round(x2, 4),
            "X3 (EBIT / Assets)": round(x3, 4),
            "X4 (Market Cap / Total Liab)": round(x4, 4),
            "X5 (Revenue / Assets)": round(x5, 4),
        },
    )


def compute_beneish_m_score(fin: dict[str, Any]) -> BeneishResult:
    c = fin["current"]
    p = fin["prior"]

    dsri = (c["receivables"] / c["revenue"]) / max(p["receivables"] / p["revenue"], 1e-6)
    gmi = (p["gross_profit"] / p["revenue"]) / max(c["gross_profit"] / c["revenue"], 1e-6)

    aq_c = max(1.0 - (c["current_assets"] + c["ppe_net"]) / c["total_assets"], 0.01)
    aq_p = max(1.0 - (p["current_assets"] + p["ppe_net"]) / p["total_assets"], 0.01)
    aqi = aq_c / aq_p

    sgi = c["revenue"] / p["revenue"]

    dep_rate_c = c["depreciation"] / (c["depreciation"] + c["ppe_net"])
    dep_rate_p = p["depreciation"] / (p["depreciation"] + p["ppe_net"])
    depi = dep_rate_p / max(dep_rate_c, 1e-6)

    sgai = (c["sga_expense"] / c["revenue"]) / max(p["sga_expense"] / p["revenue"], 1e-6)

    lvg_c = (c["current_liabilities"] + c["long_term_debt"]) / c["total_assets"]
    lvg_p = (p["current_liabilities"] + p["long_term_debt"]) / p["total_assets"]
    lvgi = lvg_c / max(lvg_p, 1e-6)

    tata = (c["net_income"] - c["operating_cash_flow"]) / c["total_assets"]

    m = (
        -4.84
        + 0.920 * dsri
        + 0.528 * gmi
        + 0.404 * aqi
        + 0.892 * sgi
        + 0.115 * depi
        - 0.172 * sgai
        + 4.679 * tata
        - 0.327 * lvgi
    )

    risk_flag = "Elevated Risk" if m > -1.78 else "Unlikely Manipulator"
    return BeneishResult(
        m_score=round(m, 2),
        risk_flag=risk_flag,  # type: ignore[arg-type]
        threshold=-1.78,
        formula="M = -4.84 + 0.92·DSRI + 0.528·GMI + 0.404·AQI + 0.892·SGI + 0.115·DEPI - 0.172·SGAI + 4.679·TATA - 0.327·LVGI",
        components={
            "DSRI": round(dsri, 3),
            "GMI": round(gmi, 3),
            "AQI": round(aqi, 3),
            "SGI": round(sgi, 3),
            "DEPI": round(depi, 3),
            "SGAI": round(sgai, 3),
            "LVGI": round(lvgi, 3),
            "TATA": round(tata, 4),
        },
    )


def evaluate_valuation(
    instrument: InstrumentSummary,
    fin: dict[str, Any] | None,
    enabled_models: list[str] | None = None,
) -> ValuationResponse:
    if fin is None:
        return ValuationResponse(
            instrument=instrument,
            supports_equity_valuation=False,
            as_of="2026-12-02",
            current_price=instrument.price,
            composite_fair_value=None,
            mispricing_pct=None,
            verdict="Macro / Non-Equity Asset",
            active_model_ids=[],
            models=[],
            piotroski=None,
            altman=None,
            beneish=None,
            macro_note=(
                f"{instrument.ticker} ({instrument.name}) is a {instrument.asset_class} instrument. "
                "Corporate cash-flow valuation models (DCF, EVA, Peter Lynch, Piotroski F-Score, Altman Z, Beneish M) "
                "apply to equities; inspect 30-year Seasonality, CFTC COT Positioning, and AI Macro Filings for this asset."
            ),
            financial_highlights={
                "Asset Class": instrument.asset_class.title(),
                "Exchange": instrument.exchange,
                "Spot / Front Price": f"${instrument.price:,.4f}" if instrument.asset_class == "forex" else f"${instrument.price:,.2f}",
                "COT Contract": instrument.cot_contract or "N/A",
            },
        )

    current_price = instrument.price
    all_models = [
        compute_dcf_model(fin, current_price),
        compute_eva_model(fin, current_price),
        compute_peter_lynch_model(fin, current_price),
    ]

    valid_ids = {m.id for m in all_models}
    if enabled_models is None:
        selected = set(valid_ids)
    else:
        selected = {m.strip().lower() for m in enabled_models if m.strip().lower() in valid_ids}

    for model in all_models:
        model.enabled = model.id in selected

    active = [m for m in all_models if m.enabled]
    if active:
        composite_fv = round(sum(m.fair_value for m in active) / len(active), 2)
        mispricing_pct = round(((composite_fv - current_price) / current_price) * 100.0, 2)
        if mispricing_pct > 5.0:
            verdict = "Undervalued"
        elif mispricing_pct < -5.0:
            verdict = "Overvalued"
        else:
            verdict = "Fairly Valued"
    else:
        composite_fv = None
        mispricing_pct = None
        verdict = "Fairly Valued"

    c = fin["current"]
    pe_ratio = current_price / c["eps_diluted"]
    fcf_yield = (c["free_cash_flow"] / (current_price * c["shares_diluted"])) * 100.0

    return ValuationResponse(
        instrument=instrument,
        supports_equity_valuation=True,
        as_of=fin["as_of"],
        current_price=current_price,
        composite_fair_value=composite_fv,
        mispricing_pct=mispricing_pct,
        verdict=verdict,  # type: ignore[arg-type]
        active_model_ids=[m.id for m in active],
        models=all_models,
        piotroski=compute_piotroski_f_score(fin),
        altman=compute_altman_z_score(fin, current_price),
        beneish=compute_beneish_m_score(fin),
        financial_highlights={
            "TTM Revenue": f"${c['revenue']/1000:.1f}B",
            "TTM Free Cash Flow": f"${c['free_cash_flow']/1000:.1f}B",
            "Gross Margin": f"{(c['gross_profit']/c['revenue'])*100:.1f}%",
            "Operating Margin": f"{(c['operating_income']/c['revenue'])*100:.1f}%",
            "P/E (TTM)": f"{pe_ratio:.1f}x",
            "FCF Yield": f"{fcf_yield:.2f}%",
        },
    )
