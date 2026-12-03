"""
SEC EDGAR adapter for Form 4 insider filings & 10-K/10-Q/transcript metadata.
Supports live SEC EDGAR submissions endpoint (`data.sec.gov/submissions/CIK{cik}.json`)
with compliant User-Agent header, falling back seamlessly to curated seed records.
"""

from __future__ import annotations
from typing import Any
import httpx

from app.adapters.base import SecEdgarAdapterBase
from app.config import get_settings
from app.data.seed_store import get_seed_store

CIK_MAP = {
    "AAPL": "0000320193",
    "NVDA": "0001045810",
    "MSFT": "0000789019",
    "AMZN": "0001018724",
    "GOOGL": "0001652044",
    "META": "0001326801",
    "AMD": "0000002488",
    "JPM": "0000019617",
    "AVGO": "0001730168",
}


class SecEdgarAdapter(SecEdgarAdapterBase):
    def __init__(self) -> None:
        self.settings = get_settings()

    async def fetch_recent_edgar_metadata(self, ticker: str) -> dict[str, Any] | None:
        cik = CIK_MAP.get(ticker.upper())
        if not cik:
            return None
        url = f"https://data.sec.gov/submissions/CIK{cik}.json"
        headers = {"User-Agent": self.settings.sec_user_agent, "Accept": "application/json"}
        try:
            async with httpx.AsyncClient(timeout=6.0) as client:
                r = await client.get(url, headers=headers)
                if r.status_code == 200:
                    return r.json()
        except Exception:
            return None
        return None

    async def fetch_form4_trades(self, ticker: str | None = None) -> list[dict[str, Any]]:
        store = get_seed_store()
        return store.get_smart_money_trades(ticker=ticker)
