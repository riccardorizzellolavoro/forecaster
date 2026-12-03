from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field


class InstrumentSummary(BaseModel):
    ticker: str
    name: str
    asset_class: Literal["equity", "forex", "crypto", "commodity", "index"]
    sector: str
    exchange: str
    currency: str = "USD"
    price: float
    change_1d_pct: float
    market_cap_usd: Optional[float] = None
    has_fundamentals: bool = True
    cot_contract: Optional[str] = None


class OhlcvBar(BaseModel):
    time: str  # YYYY-MM-DD
    open: float
    high: float
    low: float
    close: float
    volume: int


class OhlcvResponse(BaseModel):
    instrument: InstrumentSummary
    source: str
    bars: list[OhlcvBar]


# --- Valuation & Quality Models ---


class FormulaStep(BaseModel):
    label: str
    expression: str
    value: str


class ValuationModelResult(BaseModel):
    id: Literal["dcf", "eva", "peter_lynch"]
    name: str
    fair_value: float
    upside_pct: float
    enabled: bool = True
    formula_latex: str
    summary: str
    inputs: dict[str, float | str]
    steps: list[FormulaStep]


class PiotroskiCriterion(BaseModel):
    code: str
    category: Literal["Profitability", "Leverage & Liquidity", "Operating Efficiency"]
    label: str
    passed: bool
    current_value: str
    prior_value: str
    rule: str


class PiotroskiResult(BaseModel):
    score: int = Field(ge=0, le=9)
    max_score: int = 9
    verdict: Literal["Strong", "Moderate", "Weak"]
    criteria: list[PiotroskiCriterion]


class AltmanResult(BaseModel):
    z_score: float
    zone: Literal["Safe Zone", "Grey Zone", "Distress Zone"]
    formula: str
    components: dict[str, float]


class BeneishResult(BaseModel):
    m_score: float
    risk_flag: Literal["Unlikely Manipulator", "Elevated Risk"]
    threshold: float = -1.78
    formula: str
    components: dict[str, float]


class ValuationResponse(BaseModel):
    instrument: InstrumentSummary
    supports_equity_valuation: bool
    as_of: str
    current_price: float
    composite_fair_value: Optional[float] = None
    mispricing_pct: Optional[float] = None  # Positive = Undervalued %, Negative = Overvalued %
    verdict: Literal["Undervalued", "Fairly Valued", "Overvalued", "Macro / Non-Equity Asset"]
    active_model_ids: list[str]
    models: list[ValuationModelResult]
    piotroski: Optional[PiotroskiResult] = None
    altman: Optional[AltmanResult] = None
    beneish: Optional[BeneishResult] = None
    macro_note: Optional[str] = None
    financial_highlights: dict[str, float | str] = Field(default_factory=dict)


# --- Seasonality & Quant Cycle Engine ---


class SeasonalPoint(BaseModel):
    day_of_year: int
    date_label: str  # e.g., "Nov 15"
    month: int
    day: int
    curve_10y: float
    curve_20y: float
    curve_30y: float


class SeasonalYearBreakdown(BaseModel):
    year: int
    start_date: str
    end_date: str
    start_price: float
    end_price: float
    return_pct: float
    max_drawdown_pct: float
    profitable: bool


class SeasonalWindowStats(BaseModel):
    start_label: str
    end_label: str
    start_day_of_year: int
    end_day_of_year: int
    horizon_years: int
    sample_years: int
    win_rate_pct: float
    avg_return_pct: float
    median_return_pct: float
    best_return_pct: float
    worst_return_pct: float
    avg_max_drawdown_pct: float
    worst_max_drawdown_pct: float
    annualized_return_pct: float
    sharpe_proxy: float
    yearly_breakdown: list[SeasonalYearBreakdown]


class SeasonalityResponse(BaseModel):
    instrument: InstrumentSummary
    available_years: int
    methodology: str
    curves: list[SeasonalPoint]
    selected_window: SeasonalWindowStats


# --- Smart Money: CFTC COT & Insider/Congress ---


class CotPoint(BaseModel):
    date: str
    price: float
    commercial_net: int
    large_spec_net: int
    small_trader_net: int
    open_interest: int
    commercial_percentile_52w: float
    large_spec_percentile_52w: float


class CotAlert(BaseModel):
    contract_code: str
    contract_name: str
    category: str
    signal: Literal["Bullish Extreme", "Bearish Extreme", "Neutral"]
    group: str
    percentile_52w: float
    net_position: int
    headline: str


class CotSeriesResponse(BaseModel):
    contract_code: str
    contract_name: str
    category: str
    source: str
    latest_date: str
    commercial_percentile_52w: float
    large_spec_percentile_52w: float
    small_trader_percentile_52w: float
    signal: Literal["Bullish Extreme", "Bearish Extreme", "Neutral"]
    points: list[CotPoint]


class SmartMoneyTrade(BaseModel):
    id: str
    source: Literal["SEC_FORM_4", "US_CONGRESS"]
    ticker: str
    company_name: str
    person_name: str
    role_or_party: str
    transaction_type: Literal["BUY", "SELL"]
    trade_date: str
    filing_date: str
    shares: Optional[float] = None
    price_at_trade: float
    current_price: float
    value_usd: float
    post_trade_return_pct: float
    is_cluster: bool = False
    cluster_size: int = 1
    filing_url: str


class SmartMoneyResponse(BaseModel):
    contracts: list[dict[str, str]]
    alerts: list[CotAlert]
    active_cot: CotSeriesResponse
    trades: list[SmartMoneyTrade]


# --- Zero-Hallucination AI Analyst (RAG) ---


class FilingParagraph(BaseModel):
    id: str
    ticker: str
    doc_type: Literal["TRANSCRIPT", "10-K", "10-Q"]
    doc_label: str       # e.g., "Transcript Q3 '26"
    fiscal_quarter: str  # e.g., "Q3 '26"
    paragraph_num: int
    citation_tag: str    # e.g., "[Transcript Q3 '26, ¶14]"
    speaker: str
    section_title: str
    published_at: str
    content: str


class RagCitation(BaseModel):
    citation_tag: str
    paragraph_id: str
    doc_label: str
    doc_type: str
    paragraph_num: int
    speaker: str
    section_title: str
    excerpt: str


class RagClaim(BaseModel):
    text: str
    citations: list[str]
    sentiment: Literal["positive", "neutral", "cautious", "warning"] = "neutral"


class RagQueryRequest(BaseModel):
    ticker: str
    question: str


class RagQueryResponse(BaseModel):
    ticker: str
    question: str
    grounded: bool
    not_disclosed: bool = False
    answer_markdown: str
    claims: list[RagClaim]
    citations: list[RagCitation]
    retrieved_paragraphs: list[FilingParagraph]
    system_guardrail: str


# --- Multi-Asset Screener ---


class ScreenerRow(BaseModel):
    ticker: str
    name: str
    asset_class: str
    sector: str
    price: float
    change_1d_pct: float
    fair_value: Optional[float] = None
    upside_pct: Optional[float] = None
    piotroski_score: Optional[int] = None
    altman_z: Optional[float] = None
    upcoming_30d_win_rate: float
    upcoming_30d_avg_return: float
    recent_insider_buys_90d: int
    recent_insider_buy_value_usd: float
    cot_signal: Optional[str] = None


class ScreenerResponse(BaseModel):
    total: int
    filters_applied: dict[str, object]
    rows: list[ScreenerRow]


# --- Funnel Lead Capture ---


class FunnelRegistrationRequest(BaseModel):
    funnel_type: Literal["crash_video", "weekly_webinar", "keynote_live"]
    email: str
    full_name: str = ""
    experience_level: str = "Intermediate"


class FunnelRegistrationResponse(BaseModel):
    id: str
    status: str
    funnel_type: str
    message: str
    ics_download_url: Optional[str] = None
