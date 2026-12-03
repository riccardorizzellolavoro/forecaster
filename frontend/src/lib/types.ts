export interface InstrumentSummary {
  ticker: string;
  name: string;
  asset_class: "equity" | "forex" | "crypto" | "commodity" | "index";
  sector: string;
  exchange: string;
  currency: string;
  price: number;
  change_1d_pct: number;
  market_cap_usd: number | null;
  has_fundamentals: boolean;
  cot_contract: string | null;
}

export interface OhlcvBar {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface OhlcvResponse {
  instrument: InstrumentSummary;
  source: string;
  bars: OhlcvBar[];
}

export interface FormulaStep {
  label: string;
  expression: string;
  value: string;
}

export interface ValuationModelResult {
  id: "dcf" | "eva" | "peter_lynch";
  name: string;
  fair_value: number;
  upside_pct: number;
  enabled: boolean;
  formula_latex: string;
  summary: string;
  inputs: Record<string, number | string>;
  steps: FormulaStep[];
}

export interface PiotroskiCriterion {
  code: string;
  category: "Profitability" | "Leverage & Liquidity" | "Operating Efficiency";
  label: string;
  passed: boolean;
  current_value: string;
  prior_value: string;
  rule: string;
}

export interface PiotroskiResult {
  score: number;
  max_score: number;
  verdict: "Strong" | "Moderate" | "Weak";
  criteria: PiotroskiCriterion[];
}

export interface AltmanResult {
  z_score: number;
  zone: "Safe Zone" | "Grey Zone" | "Distress Zone";
  formula: string;
  components: Record<string, number>;
}

export interface BeneishResult {
  m_score: number;
  risk_flag: "Unlikely Manipulator" | "Elevated Risk";
  threshold: number;
  formula: string;
  components: Record<string, number>;
}

export interface ValuationResponse {
  instrument: InstrumentSummary;
  supports_equity_valuation: boolean;
  as_of: string;
  current_price: number;
  composite_fair_value: number | null;
  mispricing_pct: number | null;
  verdict: "Undervalued" | "Fairly Valued" | "Overvalued" | "Macro / Non-Equity Asset";
  active_model_ids: string[];
  models: ValuationModelResult[];
  piotroski: PiotroskiResult | null;
  altman: AltmanResult | null;
  beneish: BeneishResult | null;
  macro_note: string | null;
  financial_highlights: Record<string, number | string>;
}

export interface SeasonalPoint {
  day_of_year: number;
  date_label: string;
  month: number;
  day: number;
  curve_10y: number;
  curve_20y: number;
  curve_30y: number;
}

export interface SeasonalYearBreakdown {
  year: number;
  start_date: string;
  end_date: string;
  start_price: number;
  end_price: number;
  return_pct: number;
  max_drawdown_pct: number;
  profitable: boolean;
}

export interface SeasonalWindowStats {
  start_label: string;
  end_label: string;
  start_day_of_year: number;
  end_day_of_year: number;
  horizon_years: number;
  sample_years: number;
  win_rate_pct: number;
  avg_return_pct: number;
  median_return_pct: number;
  best_return_pct: number;
  worst_return_pct: number;
  avg_max_drawdown_pct: number;
  worst_max_drawdown_pct: number;
  annualized_return_pct: number;
  sharpe_proxy: number;
  yearly_breakdown: SeasonalYearBreakdown[];
}

export interface SeasonalityResponse {
  instrument: InstrumentSummary;
  available_years: number;
  methodology: string;
  curves: SeasonalPoint[];
  selected_window: SeasonalWindowStats;
}

export interface CotPoint {
  date: string;
  price: number;
  commercial_net: number;
  large_spec_net: number;
  small_trader_net: number;
  open_interest: number;
  commercial_percentile_52w: number;
  large_spec_percentile_52w: number;
}

export interface CotAlert {
  contract_code: string;
  contract_name: string;
  category: string;
  signal: "Bullish Extreme" | "Bearish Extreme" | "Neutral";
  group: string;
  percentile_52w: number;
  net_position: number;
  headline: string;
}

export interface CotSeriesResponse {
  contract_code: string;
  contract_name: string;
  category: string;
  source: string;
  latest_date: string;
  commercial_percentile_52w: number;
  large_spec_percentile_52w: number;
  small_trader_percentile_52w: number;
  signal: "Bullish Extreme" | "Bearish Extreme" | "Neutral";
  points: CotPoint[];
}

export interface SmartMoneyTrade {
  id: string;
  source: "SEC_FORM_4" | "US_CONGRESS";
  ticker: string;
  company_name: string;
  person_name: string;
  role_or_party: string;
  transaction_type: "BUY" | "SELL";
  trade_date: string;
  filing_date: string;
  shares: number | null;
  price_at_trade: number;
  current_price: number;
  value_usd: number;
  post_trade_return_pct: number;
  is_cluster: boolean;
  cluster_size: number;
  filing_url: string;
}

export interface SmartMoneyResponse {
  contracts: Array<{ code: string; name: string; category: string }>;
  alerts: CotAlert[];
  active_cot: CotSeriesResponse;
  trades: SmartMoneyTrade[];
}

export interface FilingParagraph {
  id: string;
  ticker: string;
  doc_type: "TRANSCRIPT" | "10-K" | "10-Q";
  doc_label: string;
  fiscal_quarter: string;
  paragraph_num: number;
  citation_tag: string;
  speaker: string;
  section_title: string;
  published_at: string;
  content: string;
}

export interface RagCitation {
  citation_tag: string;
  paragraph_id: string;
  doc_label: string;
  doc_type: string;
  paragraph_num: number;
  speaker: string;
  section_title: string;
  excerpt: string;
}

export interface RagClaim {
  text: string;
  citations: string[];
  sentiment: "positive" | "neutral" | "cautious" | "warning";
}

export interface RagQueryResponse {
  ticker: string;
  question: string;
  grounded: boolean;
  not_disclosed: boolean;
  answer_markdown: string;
  claims: RagClaim[];
  citations: RagCitation[];
  retrieved_paragraphs: FilingParagraph[];
  system_guardrail: string;
}

export interface ScreenerRow {
  ticker: string;
  name: string;
  asset_class: string;
  sector: string;
  price: number;
  change_1d_pct: number;
  fair_value: number | null;
  upside_pct: number | null;
  piotroski_score: number | null;
  altman_z: number | null;
  upcoming_30d_win_rate: number;
  upcoming_30d_avg_return: number;
  recent_insider_buys_90d: number;
  recent_insider_buy_value_usd: number;
  cot_signal: string | null;
}

export interface ScreenerResponse {
  total: number;
  filters_applied: Record<string, unknown>;
  rows: ScreenerRow[];
}

export interface UserSession {
  authenticated: boolean;
  email?: string;
  name?: string;
  tier?: string;
  trialDaysLeft?: number;
}
