import type {
  FilingParagraph,
  InstrumentSummary,
  OhlcvResponse,
  RagQueryResponse,
  ScreenerResponse,
  SeasonalityResponse,
  SmartMoneyResponse,
  ValuationResponse,
} from "./types";

const BASE = "/api/backend";

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.detail) detail = String(err.detail);
    } catch {
      // ignore json parse error
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getInstruments: (q = "") =>
    fetchJson<InstrumentSummary[]>(`/instruments${q ? `?q=${encodeURIComponent(q)}` : ""}`),

  getOhlcv: (ticker: string, days = 504) =>
    fetchJson<OhlcvResponse>(`/ohlcv/${encodeURIComponent(ticker)}?days=${days}`),

  getValuation: (ticker: string, enabledModels?: string[]) => {
    const query =
      enabledModels !== undefined
        ? `?models=${encodeURIComponent(enabledModels.join(","))}`
        : "";
    return fetchJson<ValuationResponse>(`/valuation/${encodeURIComponent(ticker)}${query}`);
  },

  getSeasonality: (ticker: string, startDoy = 319, endDoy = 365, horizon = 20) =>
    fetchJson<SeasonalityResponse>(
      `/seasonality/${encodeURIComponent(ticker)}?start_doy=${startDoy}&end_doy=${endDoy}&horizon=${horizon}`
    ),

  getSmartMoney: (params: {
    contract?: string;
    source?: string;
    transaction_type?: string;
    ticker?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params.contract) qs.set("contract", params.contract);
    if (params.source) qs.set("source", params.source);
    if (params.transaction_type) qs.set("transaction_type", params.transaction_type);
    if (params.ticker) qs.set("ticker", params.ticker);
    return fetchJson<SmartMoneyResponse>(`/smart-money?${qs.toString()}`);
  },

  getFilings: (ticker: string) =>
    fetchJson<FilingParagraph[]>(`/rag/filings/${encodeURIComponent(ticker)}`),

  queryAnalyst: (ticker: string, question: string) =>
    fetchJson<RagQueryResponse>(`/rag/query`, {
      method: "POST",
      body: JSON.stringify({ ticker, question }),
    }),

  getScreener: (params: {
    min_upside?: number | null;
    min_piotroski?: number | null;
    min_seasonal_win_rate?: number | null;
    only_insider_buys?: boolean;
    asset_class?: string;
    search?: string;
    sort_by?: string;
    sort_dir?: "asc" | "desc";
  }) => {
    const qs = new URLSearchParams();
    if (params.min_upside !== null && params.min_upside !== undefined) {
      qs.set("min_upside", String(params.min_upside));
    }
    if (params.min_piotroski !== null && params.min_piotroski !== undefined) {
      qs.set("min_piotroski", String(params.min_piotroski));
    }
    if (params.min_seasonal_win_rate !== null && params.min_seasonal_win_rate !== undefined) {
      qs.set("min_seasonal_win_rate", String(params.min_seasonal_win_rate));
    }
    if (params.only_insider_buys) qs.set("only_insider_buys", "true");
    if (params.asset_class && params.asset_class !== "all") {
      qs.set("asset_class", params.asset_class);
    }
    if (params.search) qs.set("search", params.search);
    if (params.sort_by) qs.set("sort_by", params.sort_by);
    if (params.sort_dir) qs.set("sort_dir", params.sort_dir);
    return fetchJson<ScreenerResponse>(`/screener?${qs.toString()}`);
  },

  registerFunnel: (payload: {
    funnel_type: "crash_video" | "weekly_webinar" | "keynote_live";
    email: string;
    full_name?: string;
    experience_level?: string;
  }) =>
    fetchJson<{
      id: string;
      status: string;
      funnel_type: string;
      message: string;
      ics_download_url?: string | null;
    }>(`/funnel/register`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
