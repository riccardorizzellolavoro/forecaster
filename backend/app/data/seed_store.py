"""
Comprehensive deterministic institutional seed store.
Provides immediate out-of-the-box 30-year daily OHLCV (1996-2026), comparative FY25/FY26 financial
statements, 156-week CFTC COT histories, SEC Form 4 cluster trades & US Congress disclosures,
and paragraph-indexed earnings transcripts / SEC filings.
"""

from __future__ import annotations

from datetime import date, timedelta
from functools import lru_cache
from typing import Any
import numpy as np
import pandas as pd

from app.data.transcripts import build_indexed_filings
from app.models.schemas import FilingParagraph


INSTRUMENT_CONFIGS: dict[str, dict[str, Any]] = {
    "AAPL": {
        "name": "Apple Inc.",
        "asset_class": "equity",
        "sector": "Technology",
        "exchange": "NASDAQ",
        "currency": "USD",
        "end_price": 248.50,
        "annual_drift": 0.21,
        "annual_vol": 0.26,
        "base_volume": 54_000_000,
        "market_cap_usd": 3_747_000_000_000,
        "cot_contract": "ES=F",
        "seed": 101,
        # Strong Q4 holiday rally (Oct-Dec) + mid-summer run (Jun-Aug)
        "seasonal_waves": [(1.0, 0.055, 0.35), (2.0, 0.032, -0.6)],
        "dec_boost": 0.0013,
    },
    "NVDA": {
        "name": "NVIDIA Corporation",
        "asset_class": "equity",
        "sector": "Semiconductors",
        "exchange": "NASDAQ",
        "currency": "USD",
        "end_price": 154.20,
        "annual_drift": 0.34,
        "annual_vol": 0.44,
        "base_volume": 245_000_000,
        "market_cap_usd": 3_778_000_000_000,
        "cot_contract": "ES=F",
        "seed": 202,
        # Classic NVDA Jan-May AI/GTC strength & Oct-Nov earnings run
        "seasonal_waves": [(1.0, 0.082, 0.15), (2.0, 0.048, 0.9)],
        "dec_boost": 0.0022,
    },
    "MSFT": {
        "name": "Microsoft Corporation",
        "asset_class": "equity",
        "sector": "Software & Cloud",
        "exchange": "NASDAQ",
        "currency": "USD",
        "end_price": 462.80,
        "annual_drift": 0.17,
        "annual_vol": 0.23,
        "base_volume": 22_000_000,
        "market_cap_usd": 3_442_000_000_000,
        "cot_contract": "ES=F",
        "seed": 303,
        "seasonal_waves": [(1.0, 0.046, -0.25), (2.0, 0.028, 0.4)],
        "dec_boost": 0.0002,
    },
    "EURUSD": {
        "name": "Euro / US Dollar",
        "asset_class": "forex",
        "sector": "G10 FX Spot",
        "exchange": "FOREX",
        "currency": "USD",
        "end_price": 1.0845,
        "annual_drift": 0.002,
        "annual_vol": 0.088,
        "base_volume": 185_000,
        "market_cap_usd": None,
        "cot_contract": "6E=F",
        "seed": 404,
        # Classic EURUSD December strength & spring pullback
        "seasonal_waves": [(1.0, 0.022, 1.35), (2.0, 0.012, -0.4)],
        "dec_boost": 0.0005,
    },
    "BTCUSD": {
        "name": "Bitcoin / US Dollar",
        "asset_class": "crypto",
        "sector": "Digital Assets",
        "exchange": "CRYPTO",
        "currency": "USD",
        "end_price": 96_420.00,
        "annual_drift": 0.36,
        "annual_vol": 0.56,
        "base_volume": 38_500,
        "market_cap_usd": 1_909_000_000_000,
        "cot_contract": "BTCUSD",
        "seed": 505,
        # Strong Q4 ("Uptober" -> Dec) & Q1 breakout
        "seasonal_waves": [(1.0, 0.125, 1.1), (2.0, 0.055, -0.3)],
        "dec_boost": 0.0014,
    },
    "GC=F": {
        "name": "Gold Futures (COMEX)",
        "asset_class": "commodity",
        "sector": "Precious Metals",
        "exchange": "COMEX",
        "currency": "USD",
        "end_price": 2_684.50,
        "annual_drift": 0.082,
        "annual_vol": 0.155,
        "base_volume": 192_000,
        "market_cap_usd": None,
        "cot_contract": "GC=F",
        "seed": 606,
        # Famous Gold Dec-Feb & Jul-Sep seasonality
        "seasonal_waves": [(1.0, 0.044, 1.45), (2.0, 0.026, 0.25)],
        "dec_boost": 0.0011,
    },
    "GOOGL": {
        "name": "Alphabet Inc.",
        "asset_class": "equity",
        "sector": "Technology",
        "exchange": "NASDAQ",
        "currency": "USD",
        "end_price": 186.90,
        "annual_drift": 0.19,
        "annual_vol": 0.27,
        "base_volume": 28_500_000,
        "market_cap_usd": 2_310_000_000_000,
        "cot_contract": "ES=F",
        "seed": 707,
        "seasonal_waves": [(1.0, 0.052, 0.8), (2.0, 0.030, -0.2)],
        "dec_boost": 0.0020,
    },
    "AMZN": {
        "name": "Amazon.com Inc.",
        "asset_class": "equity",
        "sector": "Consumer & Cloud",
        "exchange": "NASDAQ",
        "currency": "USD",
        "end_price": 218.40,
        "annual_drift": 0.22,
        "annual_vol": 0.31,
        "base_volume": 41_200_000,
        "market_cap_usd": 2_295_000_000_000,
        "cot_contract": "ES=F",
        "seed": 808,
        "seasonal_waves": [(1.0, 0.062, 0.65), (2.0, 0.034, -0.5)],
        "dec_boost": 0.0022,
    },
    "META": {
        "name": "Meta Platforms Inc.",
        "asset_class": "equity",
        "sector": "Communication Services",
        "exchange": "NASDAQ",
        "currency": "USD",
        "end_price": 612.30,
        "annual_drift": 0.21,
        "annual_vol": 0.34,
        "base_volume": 14_800_000,
        "market_cap_usd": 1_548_000_000_000,
        "cot_contract": "ES=F",
        "seed": 909,
        "seasonal_waves": [(1.0, 0.058, 0.3), (2.0, 0.025, 0.6)],
        "dec_boost": -0.0005,
    },
    "AMD": {
        "name": "Advanced Micro Devices",
        "asset_class": "equity",
        "sector": "Semiconductors",
        "exchange": "NASDAQ",
        "currency": "USD",
        "end_price": 142.60,
        "annual_drift": 0.20,
        "annual_vol": 0.45,
        "base_volume": 49_000_000,
        "market_cap_usd": 231_000_000_000,
        "cot_contract": "ES=F",
        "seed": 1010,
        "seasonal_waves": [(1.0, 0.072, 1.0), (2.0, 0.042, 0.1)],
        "dec_boost": 0.0024,
    },
    "JPM": {
        "name": "JPMorgan Chase & Co.",
        "asset_class": "equity",
        "sector": "Financials",
        "exchange": "NYSE",
        "currency": "USD",
        "end_price": 238.10,
        "annual_drift": 0.13,
        "annual_vol": 0.24,
        "base_volume": 9_400_000,
        "market_cap_usd": 674_000_000_000,
        "cot_contract": "ES=F",
        "seed": 1111,
        "seasonal_waves": [(1.0, 0.042, 0.9), (2.0, 0.021, -0.3)],
        "dec_boost": 0.0004,
    },
    "AVGO": {
        "name": "Broadcom Inc.",
        "asset_class": "equity",
        "sector": "Semiconductors",
        "exchange": "NASDAQ",
        "currency": "USD",
        "end_price": 189.40,
        "annual_drift": 0.25,
        "annual_vol": 0.33,
        "base_volume": 27_300_000,
        "market_cap_usd": 884_000_000_000,
        "cot_contract": "ES=F",
        "seed": 1212,
        "seasonal_waves": [(1.0, 0.056, 0.7), (2.0, 0.031, 0.2)],
        "dec_boost": 0.0001,
    },
    "ES=F": {
        "name": "E-mini S&P 500 Futures",
        "asset_class": "index",
        "sector": "Equity Index Futures",
        "exchange": "CME",
        "currency": "USD",
        "end_price": 6_085.00,
        "annual_drift": 0.095,
        "annual_vol": 0.165,
        "base_volume": 1_650_000,
        "market_cap_usd": None,
        "cot_contract": "ES=F",
        "seed": 1313,
        "seasonal_waves": [(1.0, 0.036, 0.85), (2.0, 0.018, -0.1)],
        "dec_boost": 0.0006,
    },
    "CL=F": {
        "name": "WTI Crude Oil Futures",
        "asset_class": "commodity",
        "sector": "Energy",
        "exchange": "NYMEX",
        "currency": "USD",
        "end_price": 71.40,
        "annual_drift": 0.032,
        "annual_vol": 0.34,
        "base_volume": 340_000,
        "market_cap_usd": None,
        "cot_contract": "CL=F",
        "seed": 1414,
        # Classic crude spring driving-season rally (Feb-Jun) & autumn dip
        "seasonal_waves": [(1.0, 0.075, -0.7), (2.0, 0.025, 0.4)],
        "dec_boost": -0.0004,
    },
}


# Financial statements (All dollar values in USD millions; shares in millions; EPS in USD)
# Includes current (FY26 TTM) and prior (FY25) snapshots for exact Piotroski, Altman, Beneish, DCF, EVA, Lynch.
FINANCIAL_SNAPSHOTS: dict[str, dict[str, Any]] = {
    "AAPL": {
        "as_of": "2026-11-01",
        "wacc": 0.078,
        "terminal_growth": 0.034,
        "tax_rate": 0.162,
        "fcf_growth_5y": 0.145,
        "eps_growth_5y_pct": 21.5,
        "dividend_yield_pct": 0.46,
        "current": {
            "revenue": 418_400, "cost_of_revenue": 222_170, "gross_profit": 196_230,
            "operating_income": 146_400, "ebitda": 158_700, "net_income": 124_200,
            "operating_cash_flow": 138_600, "capex": 12_800, "free_cash_flow": 125_800,
            "total_assets": 374_200, "current_assets": 158_400, "cash_and_equivalents": 67_400,
            "receivables": 61_800, "ppe_net": 48_900,
            "total_liabilities": 292_100, "current_liabilities": 144_200,
            "long_term_debt": 84_500, "total_debt": 96_200, "shareholders_equity": 82_100,
            "retained_earnings": 18_400, "sga_expense": 26_100, "depreciation": 12_300,
            "shares_diluted": 15_080, "eps_diluted": 8.24,
        },
        "prior": {
            "revenue": 391_035, "cost_of_revenue": 210_352, "gross_profit": 180_683,
            "operating_income": 123_216, "net_income": 101_956, "operating_cash_flow": 118_254,
            "total_assets": 364_980, "current_assets": 152_987, "receivables": 60_932,
            "ppe_net": 45_680, "total_liabilities": 308_030, "current_liabilities": 140_400,
            "long_term_debt": 89_800, "sga_expense": 26_097, "depreciation": 11_445,
            "shares_diluted": 15_480,
        },
    },
    "NVDA": {
        "as_of": "2026-11-24",
        "wacc": 0.092,
        "terminal_growth": 0.040,
        "tax_rate": 0.145,
        "fcf_growth_5y": 0.285,
        "eps_growth_5y_pct": 33.5,
        "dividend_yield_pct": 0.03,
        "current": {
            "revenue": 161_500, "cost_of_revenue": 42_150, "gross_profit": 119_350,
            "operating_income": 104_800, "ebitda": 107_900, "net_income": 91_400,
            "operating_cash_flow": 99_600, "capex": 4_900, "free_cash_flow": 94_700,
            "total_assets": 126_400, "current_assets": 94_800, "cash_and_equivalents": 48_600,
            "receivables": 18_900, "ppe_net": 7_400,
            "total_liabilities": 34_200, "current_liabilities": 21_100,
            "long_term_debt": 8_500, "total_debt": 9_400, "shareholders_equity": 92_200,
            "retained_earnings": 74_800, "sga_expense": 3_950, "depreciation": 3_100,
            "shares_diluted": 24_500, "eps_diluted": 3.73,
        },
        "prior": {
            "revenue": 124_800, "cost_of_revenue": 33_200, "gross_profit": 91_600,
            "operating_income": 77_200, "net_income": 66_400, "operating_cash_flow": 69_800,
            "total_assets": 96_200, "current_assets": 71_500, "receivables": 15_400,
            "ppe_net": 5_600, "total_liabilities": 31_400, "current_liabilities": 18_600,
            "long_term_debt": 9_200, "sga_expense": 3_420, "depreciation": 2_450,
            "shares_diluted": 24_620,
        },
    },
    "MSFT": {
        "as_of": "2026-10-28",
        "wacc": 0.082,
        "terminal_growth": 0.036,
        "tax_rate": 0.182,
        "fcf_growth_5y": 0.175,
        "eps_growth_5y_pct": 20.5,
        "dividend_yield_pct": 0.72,
        "current": {
            "revenue": 276_400, "cost_of_revenue": 85_100, "gross_profit": 191_300,
            "operating_income": 124_400, "ebitda": 149_800, "net_income": 98_100,
            "operating_cash_flow": 134_800, "capex": 44_600, "free_cash_flow": 90_200,
            "total_assets": 548_200, "current_assets": 176_500, "cash_and_equivalents": 78_400,
            "receivables": 58_200, "ppe_net": 168_400,
            "total_liabilities": 248_600, "current_liabilities": 124_900,
            "long_term_debt": 42_900, "total_debt": 49_100, "shareholders_equity": 299_600,
            "retained_earnings": 196_400, "sga_expense": 33_400, "depreciation": 25_400,
            "shares_diluted": 7_435, "eps_diluted": 13.19,
        },
        "prior": {
            "revenue": 245_122, "cost_of_revenue": 76_480, "gross_profit": 168_642,
            "operating_income": 109_433, "net_income": 88_136, "operating_cash_flow": 118_548,
            "total_assets": 512_163, "current_assets": 159_734, "receivables": 56_924,
            "ppe_net": 135_591, "total_liabilities": 243_686, "current_liabilities": 125_286,
            "long_term_debt": 44_937, "sga_expense": 32_060, "depreciation": 22_287,
            "shares_diluted": 7_465,
        },
    },
    "GOOGL": {
        "as_of": "2026-10-29",
        "wacc": 0.084,
        "terminal_growth": 0.036,
        "tax_rate": 0.165,
        "fcf_growth_5y": 0.185,
        "eps_growth_5y_pct": 21.8,
        "dividend_yield_pct": 0.44,
        "current": {
            "revenue": 372_800, "cost_of_revenue": 154_200, "gross_profit": 218_600,
            "operating_income": 131_200, "ebitda": 150_300, "net_income": 109_800,
            "operating_cash_flow": 152_400, "capex": 48_800, "free_cash_flow": 103_600,
            "total_assets": 456_200, "current_assets": 182_400, "cash_and_equivalents": 108_600,
            "receivables": 51_400, "ppe_net": 164_800,
            "total_liabilities": 118_400, "current_liabilities": 84_200,
            "long_term_debt": 12_400, "total_debt": 13_800, "shareholders_equity": 337_800,
            "retained_earnings": 266_500, "sga_expense": 42_100, "depreciation": 19_100,
            "shares_diluted": 12_360, "eps_diluted": 8.88,
        },
        "prior": {
            "revenue": 334_500, "cost_of_revenue": 141_200, "gross_profit": 193_300,
            "operating_income": 104_800, "net_income": 89_600, "operating_cash_flow": 124_200,
            "total_assets": 424_600, "current_assets": 168_900, "receivables": 49_200,
            "ppe_net": 142_300, "total_liabilities": 119_800, "current_liabilities": 83_100,
            "long_term_debt": 13_200, "sga_expense": 40_900, "depreciation": 16_200,
            "shares_diluted": 12_580,
        },
    },
    "AMZN": {
        "as_of": "2026-10-31",
        "wacc": 0.088,
        "terminal_growth": 0.038,
        "tax_rate": 0.175,
        "fcf_growth_5y": 0.245,
        "eps_growth_5y_pct": 28.4,
        "dividend_yield_pct": 0.0,
        "current": {
            "revenue": 684_200, "cost_of_revenue": 342_100, "gross_profit": 342_100,
            "operating_income": 94_400, "ebitda": 150_800, "net_income": 79_800,
            "operating_cash_flow": 156_500, "capex": 64_500, "free_cash_flow": 92_000,
            "total_assets": 612_400, "current_assets": 198_200, "cash_and_equivalents": 96_400,
            "receivables": 56_800, "ppe_net": 258_400,
            "total_liabilities": 324_800, "current_liabilities": 171_200,
            "long_term_debt": 54_200, "total_debt": 61_800, "shareholders_equity": 287_600,
            "retained_earnings": 182_400, "sga_expense": 52_600, "depreciation": 56_400,
            "shares_diluted": 10_510, "eps_diluted": 7.59,
        },
        "prior": {
            "revenue": 614_800, "cost_of_revenue": 318_600, "gross_profit": 296_200,
            "operating_income": 59_800, "net_income": 49_200, "operating_cash_flow": 116_400,
            "total_assets": 572_100, "current_assets": 176_800, "receivables": 53_200,
            "ppe_net": 226_100, "total_liabilities": 334_200, "current_liabilities": 168_400,
            "long_term_debt": 58_300, "sga_expense": 50_800, "depreciation": 51_200,
            "shares_diluted": 10_560,
        },
    },
    "META": {
        "as_of": "2026-10-30",
        "wacc": 0.095,
        "terminal_growth": 0.032,
        "tax_rate": 0.160,
        "fcf_growth_5y": 0.145,
        "eps_growth_5y_pct": 16.0,
        "dividend_yield_pct": 0.34,
        "current": {
            "revenue": 184_600, "cost_of_revenue": 36_200, "gross_profit": 148_400,
            "operating_income": 76_800, "ebitda": 93_200, "net_income": 64_200,
            "operating_cash_flow": 95_200, "capex": 44_500, "free_cash_flow": 50_700,
            "total_assets": 274_800, "current_assets": 98_400, "cash_and_equivalents": 74_200,
            "receivables": 18_400, "ppe_net": 124_600,
            "total_liabilities": 86_400, "current_liabilities": 38_200,
            "long_term_debt": 31_400, "total_debt": 33_200, "shareholders_equity": 188_400,
            "retained_earnings": 124_800, "sga_expense": 23_400, "depreciation": 16_400,
            "shares_diluted": 2_580, "eps_diluted": 24.88,
        },
        "prior": {
            "revenue": 158_400, "cost_of_revenue": 30_100, "gross_profit": 128_300,
            "operating_income": 66_200, "net_income": 56_800, "operating_cash_flow": 84_600,
            "total_assets": 248_600, "current_assets": 92_100, "receivables": 16_900,
            "ppe_net": 106_400, "total_liabilities": 84_200, "current_liabilities": 34_800,
            "long_term_debt": 29_100, "sga_expense": 22_100, "depreciation": 14_200,
            "shares_diluted": 2_570,
        },
    },
    "AMD": {
        "as_of": "2026-11-03",
        "wacc": 0.095,
        "terminal_growth": 0.038,
        "tax_rate": 0.140,
        "fcf_growth_5y": 0.255,
        "eps_growth_5y_pct": 29.0,
        "dividend_yield_pct": 0.0,
        "current": {
            "revenue": 32_400, "cost_of_revenue": 14_740, "gross_profit": 17_660,
            "operating_income": 10_640, "ebitda": 13_420, "net_income": 9_150,
            "operating_cash_flow": 12_120, "capex": 920, "free_cash_flow": 11_200,
            "total_assets": 74_800, "current_assets": 21_400, "cash_and_equivalents": 8_400,
            "receivables": 6_200, "ppe_net": 2_450,
            "total_liabilities": 14_200, "current_liabilities": 8_100,
            "long_term_debt": 1_720, "total_debt": 2_100, "shareholders_equity": 60_600,
            "retained_earnings": 12_800, "sga_expense": 2_780, "depreciation": 2_780,
            "shares_diluted": 1_620, "eps_diluted": 5.65,
        },
        "prior": {
            "revenue": 26_100, "cost_of_revenue": 12_528, "gross_profit": 13_572,
            "operating_income": 6_180, "net_income": 5_240, "operating_cash_flow": 7_820,
            "total_assets": 69_200, "current_assets": 18_200, "receivables": 5_540,
            "ppe_net": 2_180, "total_liabilities": 14_800, "current_liabilities": 7_950,
            "long_term_debt": 2_180, "sga_expense": 2_540, "depreciation": 2_490,
            "shares_diluted": 1_635,
        },
    },
    "JPM": {
        "as_of": "2026-10-15",
        "wacc": 0.095,
        "terminal_growth": 0.025,
        "tax_rate": 0.210,
        "fcf_growth_5y": 0.075,
        "eps_growth_5y_pct": 10.2,
        "dividend_yield_pct": 2.18,
        "current": {
            "revenue": 176_800, "cost_of_revenue": 78_200, "gross_profit": 98_600,
            "operating_income": 62_400, "ebitda": 67_800, "net_income": 50_800,
            "operating_cash_flow": 55_200, "capex": 4_400, "free_cash_flow": 50_800,
            "total_assets": 4_120_000, "current_assets": 1_240_000, "cash_and_equivalents": 512_000,
            "receivables": 124_000, "ppe_net": 32_400,
            "total_liabilities": 3_768_000, "current_liabilities": 1_120_000,
            "long_term_debt": 398_000, "total_debt": 418_000, "shareholders_equity": 352_000,
            "retained_earnings": 344_000, "sga_expense": 27_200, "depreciation": 5_400,
            "shares_diluted": 2_830, "eps_diluted": 17.95,
        },
        "prior": {
            "revenue": 164_200, "cost_of_revenue": 74_800, "gross_profit": 89_400,
            "operating_income": 65_100, "net_income": 52_100, "operating_cash_flow": 58_400,
            "total_assets": 3_998_000, "current_assets": 1_180_000, "receivables": 119_000,
            "ppe_net": 30_800, "total_liabilities": 3_670_000, "current_liabilities": 1_054_000,
            "long_term_debt": 394_000, "sga_expense": 26_100, "depreciation": 5_100,
            "shares_diluted": 2_890,
        },
    },
    "AVGO": {
        "as_of": "2026-11-05",
        "wacc": 0.088,
        "terminal_growth": 0.036,
        "tax_rate": 0.148,
        "fcf_growth_5y": 0.215,
        "eps_growth_5y_pct": 24.5,
        "dividend_yield_pct": 1.24,
        "current": {
            "revenue": 61_400, "cost_of_revenue": 15_960, "gross_profit": 45_440,
            "operating_income": 35_800, "ebitda": 42_100, "net_income": 30_400,
            "operating_cash_flow": 37_200, "capex": 1_100, "free_cash_flow": 36_100,
            "total_assets": 172_400, "current_assets": 24_800, "cash_and_equivalents": 14_200,
            "receivables": 6_400, "ppe_net": 3_200,
            "total_liabilities": 98_600, "current_liabilities": 17_400,
            "long_term_debt": 61_400, "total_debt": 64_200, "shareholders_equity": 73_800,
            "retained_earnings": 16_400, "sga_expense": 4_120, "depreciation": 6_300,
            "shares_diluted": 4_670, "eps_diluted": 6.51,
        },
        "prior": {
            "revenue": 51_600, "cost_of_revenue": 14_190, "gross_profit": 37_410,
            "operating_income": 26_400, "net_income": 21_900, "operating_cash_flow": 27_800,
            "total_assets": 168_200, "current_assets": 21_200, "receivables": 5_900,
            "ppe_net": 3_050, "total_liabilities": 104_200, "current_liabilities": 16_800,
            "long_term_debt": 68_500, "sga_expense": 3_980, "depreciation": 5_800,
            "shares_diluted": 4_710,
        },
    },
}


COT_CONTRACTS: dict[str, dict[str, Any]] = {
    "GC=F": {
        "contract_name": "Gold Futures (COMEX)",
        "category": "Metals",
        "price_ticker": "GC=F",
        "base_oi": 518_000,
        "comm_center": -185_000,
        "comm_amp": 95_000,
        "spec_center": 165_000,
        "spec_amp": 92_000,
        "end_comm_bias": -1.45,  # Crowded speculators / low commercial percentile -> Bearish Extreme
        "seed": 71,
    },
    "ES=F": {
        "contract_name": "E-mini S&P 500 (CME)",
        "category": "Indices",
        "price_ticker": "ES=F",
        "base_oi": 2_280_000,
        "comm_center": 42_000,
        "comm_amp": 160_000,
        "spec_center": -18_000,
        "spec_amp": 145_000,
        "end_comm_bias": -0.25,  # Balanced Neutral zone
        "seed": 72,
    },
    "CL=F": {
        "contract_name": "WTI Crude Oil (NYMEX)",
        "category": "Energy",
        "price_ticker": "CL=F",
        "base_oi": 1_740_000,
        "comm_center": -210_000,
        "comm_amp": 125_000,
        "spec_center": 195_000,
        "spec_amp": 118_000,
        "end_comm_bias": 1.35,  # Strong Commercial Bullish Extreme
        "seed": 73,
    },
    "6E=F": {
        "contract_name": "Euro FX Futures (CME)",
        "category": "FX",
        "price_ticker": "EURUSD",
        "base_oi": 695_000,
        "comm_center": -12_000,
        "comm_amp": 115_000,
        "spec_center": 8_000,
        "spec_amp": 110_000,
        "end_comm_bias": 1.25,  # Strong Commercial Bullish Extreme on EUR
        "seed": 74,
    },
    "BTCUSD": {
        "contract_name": "Bitcoin Futures (CME)",
        "category": "Crypto",
        "price_ticker": "BTCUSD",
        "base_oi": 38_400,
        "comm_center": -6_200,
        "comm_amp": 5_400,
        "spec_center": 4_800,
        "spec_amp": 5_100,
        "end_comm_bias": -1.50,  # Large Speculator crowded long extreme -> Bearish Extreme
        "seed": 75,
    },
}


class SeedDataStore:
    def __init__(self) -> None:
        self._ohlcv_cache: dict[str, pd.DataFrame] = {}
        self._cot_cache: dict[str, list[dict[str, Any]]] = {}
        self._filings: dict[str, list[FilingParagraph]] = build_indexed_filings()
        self._funnel_leads: list[dict[str, Any]] = []
        self._smart_money_trades: list[dict[str, Any]] = self._build_smart_money_trades()

    def list_tickers(self) -> list[str]:
        return list(INSTRUMENT_CONFIGS.keys())

    def get_instrument_meta(self, ticker: str) -> dict[str, Any]:
        t = ticker.upper()
        if t not in INSTRUMENT_CONFIGS:
            raise KeyError(f"Unknown ticker: {ticker}")
        cfg = INSTRUMENT_CONFIGS[t]
        df = self.get_ohlcv(t)
        last_close = float(df["close"].iloc[-1])
        prev_close = float(df["close"].iloc[-2])
        chg_pct = ((last_close - prev_close) / prev_close) * 100.0
        return {
            "ticker": t,
            "name": cfg["name"],
            "asset_class": cfg["asset_class"],
            "sector": cfg["sector"],
            "exchange": cfg["exchange"],
            "currency": cfg["currency"],
            "price": round(last_close, 4 if cfg["asset_class"] == "forex" else 2),
            "change_1d_pct": round(chg_pct, 2),
            "market_cap_usd": cfg["market_cap_usd"],
            "has_fundamentals": t in FINANCIAL_SNAPSHOTS,
            "cot_contract": cfg["cot_contract"],
        }

    def get_ohlcv(self, ticker: str) -> pd.DataFrame:
        t = ticker.upper()
        if t not in INSTRUMENT_CONFIGS:
            raise KeyError(f"Unknown ticker: {ticker}")
        if t in self._ohlcv_cache:
            return self._ohlcv_cache[t]

        cfg = INSTRUMENT_CONFIGS[t]
        rng = np.random.default_rng(cfg["seed"])

        # Business days across 30+ full calendar years (1996-01-02 to 2026-12-02)
        dates = pd.bdate_range("1996-01-02", "2026-12-02")
        n = len(dates)
        dt = 1.0 / 252.0
        doy = dates.day_of_year.to_numpy(dtype=np.float64)
        theta = 2.0 * np.pi * (doy / 365.25)

        # Deterministic seasonal daily drift component (derivative of smooth harmonic waves + Dec window lift)
        seasonal_daily = np.zeros(n, dtype=np.float64)
        for freq, amp, phase in cfg["seasonal_waves"]:
            # Derivative of amp * sin(freq * theta + phase) with respect to trading day
            seasonal_daily += amp * freq * (2.0 * np.pi / 252.0) * np.cos(freq * theta + phase)

        # Reinforce late-Nov / December seasonality window where configured
        dec_mask = (doy >= 318) & (doy <= 362)
        seasonal_daily[dec_mask] += cfg["dec_boost"]

        # Stochastic daily log returns with subtle volatility clustering
        shocks = rng.standard_normal(n)
        vol_daily = cfg["annual_vol"] * np.sqrt(dt)
        drift_daily = (cfg["annual_drift"] - 0.5 * cfg["annual_vol"] ** 2) * dt

        log_rets = drift_daily + seasonal_daily + vol_daily * shocks
        log_rets[0] = 0.0
        cum_log = np.cumsum(log_rets)

        # Anchor final close strictly to target end_price
        raw_close = np.exp(cum_log - cum_log[-1]) * cfg["end_price"]

        # Construct realistic OHLC bars
        intraday_spread = np.abs(rng.normal(0.0, vol_daily * 0.65, size=n)) + vol_daily * 0.25
        open_gap = rng.normal(0.0, vol_daily * 0.22, size=n)
        opens = np.empty(n, dtype=np.float64)
        opens[0] = raw_close[0]
        opens[1:] = raw_close[:-1] * (1.0 + open_gap[1:])

        highs = np.maximum(opens, raw_close) * (1.0 + intraday_spread * 0.55)
        lows = np.minimum(opens, raw_close) * (1.0 - intraday_spread * 0.55)
        lows = np.maximum(lows, 0.0001)

        vol_mult = np.exp(rng.normal(0.0, 0.35, size=n)) * (1.0 + np.abs(shocks) * 0.35)
        volumes = np.maximum((cfg["base_volume"] * vol_mult).astype(np.int64), 1_000)

        decimals = 4 if cfg["asset_class"] == "forex" else 2
        df = pd.DataFrame({
            "date": dates,
            "open": np.round(opens, decimals),
            "high": np.round(highs, decimals),
            "low": np.round(lows, decimals),
            "close": np.round(raw_close, decimals),
            "volume": volumes,
        })
        self._ohlcv_cache[t] = df
        return df

    def get_financials(self, ticker: str) -> dict[str, Any] | None:
        return FINANCIAL_SNAPSHOTS.get(ticker.upper())

    def get_cot_history(self, contract_code: str) -> list[dict[str, Any]]:
        code = contract_code.upper()
        if code not in COT_CONTRACTS:
            code = "GC=F"
        if code in self._cot_cache:
            return self._cot_cache[code]

        meta = COT_CONTRACTS[code]
        rng = np.random.default_rng(meta["seed"])
        price_df = self.get_ohlcv(meta["price_ticker"])

        # Weekly Tuesdays for 156 weeks ending 2026-12-01
        end_dt = date(2026, 12, 1)
        weeks = [end_dt - timedelta(days=7 * i) for i in range(155, -1, -1)]
        n = len(weeks)
        t_idx = np.linspace(0, 1, n)

        # Cyclical positioning + smooth move toward target end bias for realistic alerts
        cycle = 0.65 * np.sin(2.0 * np.pi * 2.2 * t_idx + 0.4) + 0.25 * np.cos(2.0 * np.pi * 4.5 * t_idx)
        noise = np.cumsum(rng.normal(0, 0.08, size=n))
        noise = (noise - noise.mean()) / (noise.std() + 1e-6) * 0.25
        ramp = np.linspace(0, 1, n) ** 2.6 * meta["end_comm_bias"]
        comm_signal = np.clip(cycle * 0.55 + noise * 0.35 + ramp, -1.05, 1.05)

        comm_net = (meta["comm_center"] + meta["comm_amp"] * comm_signal).astype(int)
        spec_net = (meta["spec_center"] - meta["spec_amp"] * comm_signal * 0.94 + rng.normal(0, meta["spec_amp"] * 0.05, size=n)).astype(int)
        small_net = -(comm_net + spec_net)  # Net positions across all three groups sum to ~0
        open_int = (meta["base_oi"] * (1.0 + 0.14 * np.sin(2.0 * np.pi * 1.5 * t_idx) + rng.normal(0, 0.03, size=n))).astype(int)

        price_df_indexed = price_df.set_index("date")["close"]
        rows: list[dict[str, Any]] = []
        for i, wk in enumerate(weeks):
            ts = pd.Timestamp(wk)
            loc = price_df_indexed.index.get_indexer([ts], method="pad")[0]
            px = float(price_df_indexed.iloc[max(loc, 0)])
            rows.append({
                "date": wk.isoformat(),
                "price": px,
                "commercial_net": int(comm_net[i]),
                "large_spec_net": int(spec_net[i]),
                "small_trader_net": int(small_net[i]),
                "open_interest": int(open_int[i]),
            })

        self._cot_cache[code] = rows
        return rows

    def _build_smart_money_trades(self) -> list[dict[str, Any]]:
        raw = [
            # SEC Form 4 Cluster Buys (AMD, GOOGL, AMZN, JPM, AAPL)
            ("f4-001", "SEC_FORM_4", "AMD", "Lisa Su", "Chair & CEO", "BUY", "2026-10-18", "2026-10-20", 42_000, 128.40, True, 3),
            ("f4-002", "SEC_FORM_4", "AMD", "Jean Hu", "EVP & CFO", "BUY", "2026-10-19", "2026-10-21", 18_500, 129.10, True, 3),
            ("f4-003", "SEC_FORM_4", "AMD", "Mark Papermaster", "EVP & CTO", "BUY", "2026-10-21", "2026-10-23", 15_000, 130.60, True, 3),
            ("f4-004", "SEC_FORM_4", "GOOGL", "Anat Ashkenazi", "SVP & CFO", "BUY", "2026-11-04", "2026-11-06", 25_000, 171.20, True, 2),
            ("f4-005", "SEC_FORM_4", "GOOGL", "John Hennessy", "Chair of Board", "BUY", "2026-11-05", "2026-11-07", 14_000, 172.50, True, 2),
            ("f4-006", "SEC_FORM_4", "AMZN", "Andrew Jassy", "President & CEO", "BUY", "2026-10-25", "2026-10-28", 30_000, 198.80, True, 2),
            ("f4-007", "SEC_FORM_4", "AMZN", "Brian Olsavsky", "SVP & CFO", "BUY", "2026-10-27", "2026-10-29", 12_500, 200.40, True, 2),
            ("f4-008", "SEC_FORM_4", "JPM", "Jamie Dimon", "Chairman & CEO", "BUY", "2026-10-22", "2026-10-24", 22_000, 221.30, False, 1),
            ("f4-009", "SEC_FORM_4", "AAPL", "Arthur Levinson", "Chairman of Board", "BUY", "2026-11-08", "2026-11-11", 16_000, 236.40, True, 2),
            ("f4-010", "SEC_FORM_4", "AAPL", "Kevan Parekh", "SVP & CFO", "BUY", "2026-11-10", "2026-11-12", 8_500, 238.10, True, 2),
            ("f4-011", "SEC_FORM_4", "NVDA", "Mark Stevens", "Director", "SELL", "2026-11-14", "2026-11-17", 120_000, 151.80, False, 1),
            ("f4-012", "SEC_FORM_4", "MSFT", "Bradford Smith", "Vice Chair & President", "SELL", "2026-11-06", "2026-11-08", 28_000, 458.20, False, 1),
            ("f4-013", "SEC_FORM_4", "AVGO", "Hock Tan", "President & CEO", "BUY", "2026-10-29", "2026-10-31", 24_000, 174.60, False, 1),
            ("f4-014", "SEC_FORM_4", "META", "Susan Li", "CFO", "SELL", "2026-11-12", "2026-11-14", 11_000, 608.50, False, 1),
            # US Congressional PTR Disclosures
            ("cg-101", "US_CONGRESS", "NVDA", "Rep. Nancy Pelosi", "House (D-CA) • Call Exercise", "BUY", "2026-10-12", "2026-10-28", 25_000, 134.50, True, 2),
            ("cg-102", "US_CONGRESS", "NVDA", "Rep. Michael McCaul", "House (R-TX) • Foreign Affairs", "BUY", "2026-10-15", "2026-11-02", 12_000, 137.20, True, 2),
            ("cg-103", "US_CONGRESS", "MSFT", "Sen. Tommy Tuberville", "Senate (R-AL) • Armed Services", "BUY", "2026-10-20", "2026-11-05", 2_200, 441.60, False, 1),
            ("cg-104", "US_CONGRESS", "GOOGL", "Rep. Josh Gottheimer", "House (D-NJ) • Financial Svcs", "BUY", "2026-11-01", "2026-11-16", 6_500, 173.40, False, 1),
            ("cg-105", "US_CONGRESS", "AMZN", "Rep. Dan Crenshaw", "House (R-TX) • Energy & Commerce", "BUY", "2026-10-28", "2026-11-14", 4_800, 202.10, False, 1),
            ("cg-106", "US_CONGRESS", "AAPL", "Rep. Ro Khanna", "House (D-CA) • Tech Caucus", "SELL", "2026-11-02", "2026-11-18", 3_100, 241.90, False, 1),
            ("cg-107", "US_CONGRESS", "AVGO", "Rep. Nancy Pelosi", "House (D-CA) • Tech Holdings", "BUY", "2026-10-08", "2026-10-25", 15_000, 169.80, False, 1),
            ("cg-108", "US_CONGRESS", "JPM", "Sen. Markwayne Mullin", "Senate (R-OK) • Banking", "BUY", "2026-11-03", "2026-11-19", 3_500, 226.40, False, 1),
        ]

        trades: list[dict[str, Any]] = []
        for (tid, src, ticker, person, role, tx_type, t_date, f_date, shares, px, is_cluster, cluster_sz) in raw:
            cfg = INSTRUMENT_CONFIGS[ticker]
            curr_px = float(cfg["end_price"])
            post_ret = ((curr_px - px) / px) * 100.0
            if tx_type == "SELL":
                # Keep actual stock performance since trade date clearly signed
                pass
            val = round(shares * px, 2)
            url = (
                f"https://www.sec.gov/edgar/browse/?CIK={ticker}"
                if src == "SEC_FORM_4"
                else f"https://disclosures-clerk.house.gov/FinancialDisclosure?ticker={ticker}"
            )
            trades.append({
                "id": tid,
                "source": src,
                "ticker": ticker,
                "company_name": cfg["name"],
                "person_name": person,
                "role_or_party": role,
                "transaction_type": tx_type,
                "trade_date": t_date,
                "filing_date": f_date,
                "shares": float(shares),
                "price_at_trade": px,
                "current_price": curr_px,
                "value_usd": val,
                "post_trade_return_pct": round(post_ret, 2),
                "is_cluster": is_cluster,
                "cluster_size": cluster_sz,
                "filing_url": url,
            })
        return sorted(trades, key=lambda x: x["trade_date"], reverse=True)

    def get_smart_money_trades(
        self,
        ticker: str | None = None,
        source: str | None = None,
        transaction_type: str | None = None,
    ) -> list[dict[str, Any]]:
        rows = self._smart_money_trades
        if ticker:
            t = ticker.upper()
            rows = [r for r in rows if r["ticker"] == t]
        if source and source != "ALL":
            rows = [r for r in rows if r["source"] == source]
        if transaction_type and transaction_type != "ALL":
            rows = [r for r in rows if r["transaction_type"] == transaction_type]
        return rows

    def get_filings(self, ticker: str) -> list[FilingParagraph]:
        return self._filings.get(ticker.upper(), [])

    def record_funnel_lead(self, lead: dict[str, Any]) -> None:
        self._funnel_leads.append(lead)

    def list_funnel_leads(self) -> list[dict[str, Any]]:
        return list(self._funnel_leads)


@lru_cache(maxsize=1)
def get_seed_store() -> SeedDataStore:
    return SeedDataStore()
