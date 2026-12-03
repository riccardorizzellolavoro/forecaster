from abc import ABC, abstractmethod
from typing import Any
import pandas as pd


class MarketDataAdapter(ABC):
    @abstractmethod
    async def fetch_daily_ohlcv(self, ticker: str, years: int = 30) -> tuple[pd.DataFrame, str]:
        """Returns (DataFrame[date, open, high, low, close, volume], source_label)."""

    @abstractmethod
    async def fetch_financial_snapshot(self, ticker: str) -> tuple[dict[str, Any] | None, str]:
        """Returns (financial statement dict with current & prior year, source_label)."""


class SecEdgarAdapterBase(ABC):
    @abstractmethod
    async def fetch_form4_trades(self, ticker: str | None = None) -> list[dict[str, Any]]:
        """Returns SEC Form 4 insider transactions."""


class CftcCotAdapterBase(ABC):
    @abstractmethod
    async def fetch_cot_history(self, contract_code: str) -> tuple[list[dict[str, Any]], str]:
        """Returns weekly CFTC COT positioning rows and data source label."""
