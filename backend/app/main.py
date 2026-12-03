"""
Forecaster Terminal FastAPI Backend Service.
Exposes deterministic valuation, 10/20/30-year detrended seasonality, CFTC COT & insider tracking,
multi-asset screening, zero-hallucination RAG filing analyst, and funnel lead capture endpoints.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from app.adapters.cftc import CftcCotAdapter
from app.adapters.eodhd_fmp import EodhdFmpMarketAdapter
from app.adapters.sec_edgar import SecEdgarAdapter
from app.config import get_settings
from app.data.seed_store import COT_CONTRACTS, get_seed_store
from app.models.schemas import (
    FilingParagraph,
    FunnelRegistrationRequest,
    FunnelRegistrationResponse,
    InstrumentSummary,
    OhlcvBar,
    OhlcvResponse,
    RagQueryRequest,
    RagQueryResponse,
    ScreenerResponse,
    SeasonalityResponse,
    SmartMoneyResponse,
    SmartMoneyTrade,
    ValuationResponse,
)
from app.quant.cot import analyze_cot_series, build_cot_alerts
from app.quant.screener import run_multi_asset_screener
from app.quant.seasonality import evaluate_seasonality
from app.quant.valuation import evaluate_valuation
from app.rag.analyst import answer_financial_query

settings = get_settings()
app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Deterministic multi-model equity valuation, 30Y detrended seasonality, CFTC COT, and citation-locked AI analyst API.",
)

origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

market_adapter = EodhdFmpMarketAdapter()
edgar_adapter = SecEdgarAdapter()
cftc_adapter = CftcCotAdapter()


def _get_instrument_or_404(ticker: str) -> InstrumentSummary:
    store = get_seed_store()
    try:
        meta = store.get_instrument_meta(ticker.upper())
        return InstrumentSummary(**meta)
    except KeyError:
        raise HTTPException(status_code=404, detail=f"Ticker '{ticker}' not found in Forecaster universe.")


@app.get("/api/health")
async def health() -> dict[str, object]:
    store = get_seed_store()
    return {
        "status": "ok",
        "service": settings.app_name,
        "tickers_loaded": len(store.list_tickers()),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/instruments", response_model=list[InstrumentSummary])
async def list_instruments(q: str = Query(default="", description="Filter by ticker, name, or sector")) -> list[InstrumentSummary]:
    store = get_seed_store()
    items = [InstrumentSummary(**store.get_instrument_meta(t)) for t in store.list_tickers()]
    if q.strip():
        ql = q.strip().lower()
        items = [
            i for i in items
            if ql in i.ticker.lower() or ql in i.name.lower() or ql in i.sector.lower() or ql in i.asset_class.lower()
        ]
    return items


@app.get("/api/ohlcv/{ticker}", response_model=OhlcvResponse)
async def get_ohlcv(
    ticker: str,
    days: int = Query(default=504, ge=30, le=8000, description="Trailing trading days to return"),
) -> OhlcvResponse:
    inst = _get_instrument_or_404(ticker)
    df, source = await market_adapter.fetch_daily_ohlcv(inst.ticker)
    sliced = df.tail(days)
    bars = [
        OhlcvBar(
            time=row.date.strftime("%Y-%m-%d"),
            open=float(row.open),
            high=float(row.high),
            low=float(row.low),
            close=float(row.close),
            volume=int(row.volume),
        )
        for row in sliced.itertuples(index=False)
    ]
    return OhlcvResponse(instrument=inst, source=source, bars=bars)


@app.get("/api/valuation/{ticker}", response_model=ValuationResponse)
async def get_valuation(
    ticker: str,
    models: str | None = Query(
        default=None,
        description="Comma-separated enabled model IDs (dcf,eva,peter_lynch). Omit for all enabled.",
    ),
) -> ValuationResponse:
    inst = _get_instrument_or_404(ticker)
    fin, _ = await market_adapter.fetch_financial_snapshot(inst.ticker)
    enabled_list: list[str] | None = None
    if models is not None:
        enabled_list = [m for m in models.split(",") if m.strip()]
    return evaluate_valuation(inst, fin, enabled_models=enabled_list)


@app.get("/api/seasonality/{ticker}", response_model=SeasonalityResponse)
async def get_seasonality(
    ticker: str,
    start_doy: int = Query(default=319, ge=1, le=365, description="Window start day-of-year (default 319 = Nov 15)"),
    end_doy: int = Query(default=365, ge=1, le=365, description="Window end day-of-year (default 365 = Dec 31)"),
    horizon: int = Query(default=20, ge=5, le=30, description="Backtest lookback horizon in years (10, 20, or 30)"),
) -> SeasonalityResponse:
    inst = _get_instrument_or_404(ticker)
    df, _ = await market_adapter.fetch_daily_ohlcv(inst.ticker)
    return evaluate_seasonality(inst, df, start_doy=start_doy, end_doy=end_doy, horizon_years=horizon)


@app.get("/api/smart-money", response_model=SmartMoneyResponse)
async def get_smart_money(
    contract: str = Query(default="GC=F", description="CFTC futures contract code (GC=F, ES=F, CL=F, 6E=F, BTCUSD)"),
    source: str = Query(default="ALL", description="Filter trades: ALL, SEC_FORM_4, US_CONGRESS"),
    transaction_type: str = Query(default="ALL", description="Filter trades: ALL, BUY, SELL"),
    ticker: str | None = Query(default=None, description="Optional ticker filter for insider/congress feed"),
) -> SmartMoneyResponse:
    code = contract.upper()
    if code not in COT_CONTRACTS:
        code = "GC=F"

    series_map = {}
    for c_code in COT_CONTRACTS:
        raw_rows, src_label = await cftc_adapter.fetch_cot_history(c_code)
        series_map[c_code] = analyze_cot_series(c_code, raw_rows, src_label)

    alerts = build_cot_alerts(series_map)
    store = get_seed_store()
    raw_trades = store.get_smart_money_trades(
        ticker=ticker,
        source=source if source != "ALL" else None,
        transaction_type=transaction_type if transaction_type != "ALL" else None,
    )
    trades = [SmartMoneyTrade(**t) for t in raw_trades]
    contracts_list = [
        {"code": c_code, "name": meta["contract_name"], "category": meta["category"]}
        for c_code, meta in COT_CONTRACTS.items()
    ]

    return SmartMoneyResponse(
        contracts=contracts_list,
        alerts=alerts,
        active_cot=series_map[code],
        trades=trades,
    )


@app.get("/api/rag/filings/{ticker}", response_model=list[FilingParagraph])
async def get_ticker_filings(ticker: str) -> list[FilingParagraph]:
    inst = _get_instrument_or_404(ticker)
    store = get_seed_store()
    return store.get_filings(inst.ticker)


@app.post("/api/rag/query", response_model=RagQueryResponse)
async def query_rag_analyst(payload: RagQueryRequest) -> RagQueryResponse:
    inst = _get_instrument_or_404(payload.ticker)
    store = get_seed_store()
    filings = store.get_filings(inst.ticker)
    return await answer_financial_query(inst.ticker, payload.question, filings)


@app.get("/api/screener", response_model=ScreenerResponse)
async def get_screener(
    min_upside: float | None = Query(default=None),
    min_piotroski: int | None = Query(default=None, ge=0, le=9),
    min_seasonal_win_rate: float | None = Query(default=None, ge=0, le=100),
    only_insider_buys: bool = Query(default=False),
    asset_class: str = Query(default="all"),
    search: str = Query(default=""),
    sort_by: str = Query(default="upside_pct"),
    sort_dir: str = Query(default="desc"),
) -> ScreenerResponse:
    return run_multi_asset_screener(
        min_upside=min_upside,
        min_piotroski=min_piotroski,
        min_seasonal_win_rate=min_seasonal_win_rate,
        only_insider_buys=only_insider_buys,
        asset_class=asset_class,
        search=search,
        sort_by=sort_by,
        sort_dir=sort_dir,
    )


@app.post("/api/funnel/register", response_model=FunnelRegistrationResponse)
async def register_funnel_lead(payload: FunnelRegistrationRequest) -> FunnelRegistrationResponse:
    if "@" not in payload.email or "." not in payload.email:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    store = get_seed_store()
    lead_id = str(uuid.uuid4())
    store.record_funnel_lead({
        "id": lead_id,
        "funnel_type": payload.funnel_type,
        "email": payload.email,
        "full_name": payload.full_name,
        "experience_level": payload.experience_level,
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    messages = {
        "crash_video": "Unlocked! Your private strategy breakdown video is now playing.",
        "weekly_webinar": "Seat confirmed for the December 2, 2026 Live Trading Ideas Webinar!",
        "keynote_live": "You're registered for Forecaster Keynote LIVE (Dec 16, 2026, 11:00 CET). Download your calendar invite below.",
    }
    return FunnelRegistrationResponse(
        id=lead_id,
        status="registered",
        funnel_type=payload.funnel_type,
        message=messages[payload.funnel_type],
        ics_download_url="/api/ics" if payload.funnel_type == "keynote_live" else None,
    )
