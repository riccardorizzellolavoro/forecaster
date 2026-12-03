-- Forecaster Terminal Production Schema
-- PostgreSQL 16+ with TimescaleDB (time-series OHLCV & seasonal curves) and pgvector (RAG filings)

CREATE EXTENSION IF NOT EXISTS timescaledb;
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Instruments / Asset Master
CREATE TABLE IF NOT EXISTS instruments (
    ticker VARCHAR(24) PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    asset_class VARCHAR(32) NOT NULL CHECK (asset_class IN ('equity', 'forex', 'crypto', 'commodity', 'index')),
    sector VARCHAR(80),
    exchange VARCHAR(40),
    currency VARCHAR(12) NOT NULL DEFAULT 'USD',
    market_cap_usd DOUBLE PRECISION,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Daily OHLCV Hypertable (30+ years)
CREATE TABLE IF NOT EXISTS ohlcv_daily (
    ticker VARCHAR(24) NOT NULL REFERENCES instruments(ticker) ON DELETE CASCADE,
    trade_date DATE NOT NULL,
    open DOUBLE PRECISION NOT NULL,
    high DOUBLE PRECISION NOT NULL,
    low DOUBLE PRECISION NOT NULL,
    close DOUBLE PRECISION NOT NULL,
    adj_close DOUBLE PRECISION NOT NULL,
    volume BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (ticker, trade_date)
);

SELECT create_hypertable('ohlcv_daily', 'trade_date', if_not_exists => TRUE);
CREATE INDEX IF NOT EXISTS idx_ohlcv_ticker_date ON ohlcv_daily (ticker, trade_date DESC);

-- 3. Precomputed Detrended Seasonal Curves (10Y / 20Y / 30Y)
CREATE TABLE IF NOT EXISTS seasonal_curves (
    ticker VARCHAR(24) NOT NULL REFERENCES instruments(ticker) ON DELETE CASCADE,
    horizon_years INT NOT NULL CHECK (horizon_years IN (10, 20, 30)),
    day_of_year INT NOT NULL CHECK (day_of_year BETWEEN 1 AND 366),
    calendar_label VARCHAR(12) NOT NULL,
    detrended_index DOUBLE PRECISION NOT NULL,
    avg_cumulative_return DOUBLE PRECISION NOT NULL,
    computed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (ticker, horizon_years, day_of_year)
);

-- 4. Financial Statements Snapshot (TTM + Prior Year for Piotroski, Altman, Beneish, DCF, EVA, Lynch)
CREATE TABLE IF NOT EXISTS financial_statements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticker VARCHAR(24) NOT NULL REFERENCES instruments(ticker) ON DELETE CASCADE,
    fiscal_year INT NOT NULL,
    period VARCHAR(8) NOT NULL DEFAULT 'FY',
    revenue DOUBLE PRECISION NOT NULL,
    cost_of_revenue DOUBLE PRECISION NOT NULL,
    gross_profit DOUBLE PRECISION NOT NULL,
    operating_income DOUBLE PRECISION NOT NULL,
    ebitda DOUBLE PRECISION NOT NULL,
    net_income DOUBLE PRECISION NOT NULL,
    operating_cash_flow DOUBLE PRECISION NOT NULL,
    capex DOUBLE PRECISION NOT NULL,
    free_cash_flow DOUBLE PRECISION NOT NULL,
    total_assets DOUBLE PRECISION NOT NULL,
    current_assets DOUBLE PRECISION NOT NULL,
    cash_and_equivalents DOUBLE PRECISION NOT NULL,
    receivables DOUBLE PRECISION NOT NULL,
    ppe_net DOUBLE PRECISION NOT NULL,
    total_liabilities DOUBLE PRECISION NOT NULL,
    current_liabilities DOUBLE PRECISION NOT NULL,
    long_term_debt DOUBLE PRECISION NOT NULL,
    total_debt DOUBLE PRECISION NOT NULL,
    shareholders_equity DOUBLE PRECISION NOT NULL,
    retained_earnings DOUBLE PRECISION NOT NULL,
    sga_expense DOUBLE PRECISION NOT NULL,
    depreciation DOUBLE PRECISION NOT NULL,
    shares_diluted DOUBLE PRECISION NOT NULL,
    eps_diluted DOUBLE PRECISION NOT NULL,
    eps_growth_5y_cagr DOUBLE PRECISION NOT NULL,
    dividend_yield DOUBLE PRECISION NOT NULL DEFAULT 0,
    wacc DOUBLE PRECISION NOT NULL DEFAULT 0.09,
    terminal_growth DOUBLE PRECISION NOT NULL DEFAULT 0.025,
    tax_rate DOUBLE PRECISION NOT NULL DEFAULT 0.21,
    UNIQUE (ticker, fiscal_year, period)
);

-- 5. CFTC Commitment of Traders (COT) Weekly Positioning Hypertable
CREATE TABLE IF NOT EXISTS cot_reports (
    contract_code VARCHAR(24) NOT NULL,
    contract_name VARCHAR(120) NOT NULL,
    category VARCHAR(32) NOT NULL CHECK (category IN ('Indices', 'Metals', 'Energy', 'FX', 'Crypto')),
    report_date DATE NOT NULL,
    commercial_long BIGINT NOT NULL,
    commercial_short BIGINT NOT NULL,
    commercial_net BIGINT NOT NULL,
    large_spec_long BIGINT NOT NULL,
    large_spec_short BIGINT NOT NULL,
    large_spec_net BIGINT NOT NULL,
    small_trader_long BIGINT NOT NULL,
    small_trader_short BIGINT NOT NULL,
    small_trader_net BIGINT NOT NULL,
    open_interest BIGINT NOT NULL,
    futures_price DOUBLE PRECISION NOT NULL,
    PRIMARY KEY (contract_code, report_date)
);

SELECT create_hypertable('cot_reports', 'report_date', if_not_exists => TRUE);

-- 6. SEC Form 4 Insiders & US Congressional Disclosures
CREATE TABLE IF NOT EXISTS smart_money_trades (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source VARCHAR(24) NOT NULL CHECK (source IN ('SEC_FORM_4', 'US_CONGRESS')),
    ticker VARCHAR(24) NOT NULL,
    person_name VARCHAR(140) NOT NULL,
    role_or_party VARCHAR(120) NOT NULL,
    transaction_type VARCHAR(16) NOT NULL CHECK (transaction_type IN ('BUY', 'SELL')),
    trade_date DATE NOT NULL,
    filing_date DATE NOT NULL,
    shares DOUBLE PRECISION,
    price_at_trade DOUBLE PRECISION NOT NULL,
    value_usd DOUBLE PRECISION NOT NULL,
    current_price DOUBLE PRECISION NOT NULL,
    cluster_id VARCHAR(64),
    filing_url TEXT
);

CREATE INDEX IF NOT EXISTS idx_smart_money_ticker_date ON smart_money_trades (ticker, trade_date DESC);

-- 7. Filing & Earnings Transcript Paragraph Chunks (pgvector for RAG)
CREATE TABLE IF NOT EXISTS filing_chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticker VARCHAR(24) NOT NULL REFERENCES instruments(ticker) ON DELETE CASCADE,
    doc_type VARCHAR(24) NOT NULL CHECK (doc_type IN ('TRANSCRIPT', '10-K', '10-Q')),
    doc_label VARCHAR(64) NOT NULL,         -- e.g., "Transcript Q3 '26", "10-K FY26"
    fiscal_quarter VARCHAR(16) NOT NULL,    -- e.g., "Q3 '26"
    paragraph_num INT NOT NULL,
    speaker VARCHAR(120),
    section_title VARCHAR(160),
    content TEXT NOT NULL,
    embedding vector(1536),
    published_at DATE NOT NULL,
    UNIQUE (ticker, doc_label, paragraph_num)
);

CREATE INDEX IF NOT EXISTS idx_filing_chunks_embedding ON filing_chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS idx_filing_chunks_ticker ON filing_chunks (ticker, doc_type);

-- 8. Users, Trials, Subscriptions (Auth.js / Clerk + Stripe) & Funnel Leads
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(140),
    password_hash TEXT,
    auth_provider VARCHAR(32) NOT NULL DEFAULT 'credentials',
    stripe_customer_id VARCHAR(120),
    subscription_tier VARCHAR(32) NOT NULL DEFAULT 'trial_7d',
    subscription_status VARCHAR(32) NOT NULL DEFAULT 'trialing',
    trial_ends_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS funnel_registrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    funnel_type VARCHAR(32) NOT NULL CHECK (funnel_type IN ('crash_video', 'weekly_webinar', 'keynote_live')),
    email VARCHAR(255) NOT NULL,
    full_name VARCHAR(140),
    experience_level VARCHAR(48),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
