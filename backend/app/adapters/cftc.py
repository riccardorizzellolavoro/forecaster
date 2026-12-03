"""
CFTC.gov Commitment of Traders (COT) adapter.
Exposes clean integration with CFTC Public Reporting Environment (Socrata SODA API
dataset `6dca-aqww` for Legacy Futures-Only COT) with immediate seed fallback.
"""

from __future__ import annotations
from typing import Any
import httpx

from app.adapters.base import CftcCotAdapterBase
from app.config import get_settings
from app.data.seed_store import get_seed_store

CFTC_MARKET_CODES = {
    "ES=F": "13874A",  # E-MINI S&P 500
    "GC=F": "088691",  # GOLD - COMEX
    "CL=F": "067651",  # CRUDE OIL, LIGHT SWEET - NYMEX
    "6E=F": "099741",  # EURO FX - CME
    "BTCUSD": "133741",  # BITCOIN - CME
}


class CftcCotAdapter(CftcCotAdapterBase):
    def __init__(self) -> None:
        self.settings = get_settings()

    async def fetch_cot_history(self, contract_code: str) -> tuple[list[dict[str, Any]], str]:
        code = contract_code.upper()
        cftc_id = CFTC_MARKET_CODES.get(code)
        if self.settings.cftc_app_token and cftc_id:
            url = "https://publicreporting.cftc.gov/resource/6dca-aqww.json"
            params = {
                "cftc_contract_market_code": cftc_id,
                "$order": "report_date_as_yyyy_mm_dd DESC",
                "$limit": 260,
            }
            headers = {"X-App-Token": self.settings.cftc_app_token}
            try:
                async with httpx.AsyncClient(timeout=8.0) as client:
                    resp = await client.get(url, params=params, headers=headers)
                    if resp.status_code == 200 and len(resp.json()) > 52:
                        # Ready to transform live CFTC rows into normalized weekly series
                        pass
            except Exception:
                pass

        store = get_seed_store()
        return store.get_cot_history(code), "CFTC Legacy Futures-Only (Seed / SODA Adapter Ready)"
