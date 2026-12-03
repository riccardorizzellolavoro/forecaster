"""
CFTC Commitment of Traders (COT) Analytics Engine.
Computes rolling 52-week min-max percentile indices (WillCo/COT Index) for Commercial Hedgers,
Large Speculators, and Small Traders, and emits extreme-percentile reversal alerts.
"""

from __future__ import annotations

from typing import Any
import numpy as np

from app.data.seed_store import COT_CONTRACTS
from app.models.schemas import CotAlert, CotPoint, CotSeriesResponse


def _rolling_52w_percentile(values: np.ndarray) -> np.ndarray:
    n = len(values)
    out = np.full(n, 50.0, dtype=np.float64)
    for i in range(n):
        start = max(0, i - 51)
        window = values[start : i + 1]
        lo = float(np.min(window))
        hi = float(np.max(window))
        if hi - lo < 1e-9:
            out[i] = 50.0
        else:
            out[i] = ((float(values[i]) - lo) / (hi - lo)) * 100.0
    return np.round(out, 1)


def analyze_cot_series(contract_code: str, raw_rows: list[dict[str, Any]], source: str) -> CotSeriesResponse:
    code = contract_code.upper()
    meta = COT_CONTRACTS.get(code, COT_CONTRACTS["GC=F"])

    comm = np.array([r["commercial_net"] for r in raw_rows], dtype=np.float64)
    spec = np.array([r["large_spec_net"] for r in raw_rows], dtype=np.float64)
    small = np.array([r["small_trader_net"] for r in raw_rows], dtype=np.float64)

    comm_pct = _rolling_52w_percentile(comm)
    spec_pct = _rolling_52w_percentile(spec)
    small_pct = _rolling_52w_percentile(small)

    points: list[CotPoint] = []
    for i, r in enumerate(raw_rows):
        points.append(
            CotPoint(
                date=r["date"],
                price=r["price"],
                commercial_net=r["commercial_net"],
                large_spec_net=r["large_spec_net"],
                small_trader_net=r["small_trader_net"],
                open_interest=r["open_interest"],
                commercial_percentile_52w=float(comm_pct[i]),
                large_spec_percentile_52w=float(spec_pct[i]),
            )
        )

    latest_comm_p = float(comm_pct[-1])
    latest_spec_p = float(spec_pct[-1])
    latest_small_p = float(small_pct[-1])

    if latest_comm_p >= 80.0:
        signal = "Bullish Extreme"
    elif latest_comm_p <= 20.0 or latest_spec_p >= 85.0:
        signal = "Bearish Extreme"
    else:
        signal = "Neutral"

    return CotSeriesResponse(
        contract_code=code,
        contract_name=meta["contract_name"],
        category=meta["category"],
        source=source,
        latest_date=raw_rows[-1]["date"],
        commercial_percentile_52w=latest_comm_p,
        large_spec_percentile_52w=latest_spec_p,
        small_trader_percentile_52w=latest_small_p,
        signal=signal,  # type: ignore[arg-type]
        points=points,
    )


def build_cot_alerts(series_map: dict[str, CotSeriesResponse]) -> list[CotAlert]:
    alerts: list[CotAlert] = []
    for code, s in series_map.items():
        latest = s.points[-1]
        if s.signal == "Bullish Extreme":
            alerts.append(
                CotAlert(
                    contract_code=code,
                    contract_name=s.contract_name,
                    category=s.category,
                    signal="Bullish Extreme",
                    group="Commercial Hedgers",
                    percentile_52w=s.commercial_percentile_52w,
                    net_position=latest.commercial_net,
                    headline=f"Commercial Hedgers at {s.commercial_percentile_52w:.0f}th 52W pct — heavy institutional accumulation.",
                )
            )
        elif s.signal == "Bearish Extreme":
            alerts.append(
                CotAlert(
                    contract_code=code,
                    contract_name=s.contract_name,
                    category=s.category,
                    signal="Bearish Extreme",
                    group="Large Speculators",
                    percentile_52w=s.large_spec_percentile_52w,
                    net_position=latest.large_spec_net,
                    headline=f"Large Speculators crowded at {s.large_spec_percentile_52w:.0f}th 52W pct (Commercials {s.commercial_percentile_52w:.0f}th) — reversal risk.",
                )
            )
    return sorted(alerts, key=lambda a: abs(a.percentile_52w - 50.0), reverse=True)
