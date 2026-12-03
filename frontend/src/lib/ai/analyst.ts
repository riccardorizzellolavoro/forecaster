/**
 * Local Citation-Locked AI Analyst with SQLite FTS5 + Drag-and-Drop Filings
 * + Terminal-Wide Read-Only Context Snapshot + Ollama / BYOK.
 */

import { localDb, type AppSettings, type StoredFilingParagraph } from "../db";
import { resolveInstrument } from "../markets";

export interface LocalFilingParagraph {
  id: string;
  citationTag: string;
  speaker: string;
  sectionTitle: string;
  content: string;
}

export interface TerminalContextSnapshot {
  symbol: string;
  name: string;
  category: string;
  price: number;
  valuation?: {
    compositeFairValue: number | null;
    mispricingPct: number | null;
    verdict: string;
    dcfFv?: number;
    evaFv?: number;
    lynchFv?: number;
    evSalesFv?: number;
    currentEvSales?: number;
    piotroskiScore?: number;
    altmanZ?: number;
    ruleOf40?: number;
    shareholdersYieldPct?: number;
  };
  seasonality: {
    winRate30dPct: number;
    avgReturn30dPct: number;
    windowLabel: string;
  };
  pattern: {
    direction: string;
    bullishProbPct: number;
    robustnessStars: number;
    closestMatchLabel: string;
    avgForwardReturnPct: number;
  };
  mood: {
    mmmScore: number;
    zone: string;
    activeDivergence: string | null;
    currentDrawdownPct: number;
    maxDrawdownPct: number;
  };
  smartMoney: {
    cotCode: string;
    cotSignal: string;
    insiderBuysCount: number;
    insiderSellsCount: number;
    hasClusterBuy: boolean;
  };
  recentNews: Array<{
    headline: string;
    impact: string;
  }>;
}

export interface AnalystClaim {
  text: string;
  citations: string[];
}

export interface AnalystResponse {
  providerUsed: string;
  notDisclosed: boolean;
  claims: AnalystClaim[];
}

const SEED_FILINGS: Record<string, LocalFilingParagraph[]> = {
  AAPL: [
    {
      id: "aapl_q4_4",
      citationTag: "[Transcript Q4 '26, ¶4]",
      speaker: "Tim Cook — CEO",
      sectionTitle: "Opening Remarks & Services Record",
      content:
        "Apple delivered record Q4 fiscal 2026 revenue of $102.4 billion (+8.2% YoY), driven by Services reaching an all-time quarterly high of $27.8 billion (+13.4% YoY). Tone shifted constructively on multi-year Apple Intelligence upgrades compared to Q3.",
    },
    {
      id: "aapl_q4_12",
      citationTag: "[Transcript Q4 '26, ¶12]",
      speaker: "Kevan Parekh — CFO",
      sectionTitle: "Guidance & Capex Shifts",
      content:
        "Full-year FY26 capex totaled $12.8 billion (+29% YoY) for Apple Silicon Private Cloud Compute clusters, guided to ~$14.5 billion in FY27. Q1 FY27 revenue is guided +6% to +8% YoY with gross margin of 46.5%–47.5%.",
    },
    {
      id: "aapl_q4_16",
      citationTag: "[Transcript Q4 '26, ¶16]",
      speaker: "Kevan Parekh — CFO",
      sectionTitle: "Red Flags — Greater China & EU DMA",
      content:
        "Two ongoing risk areas: Greater China revenue declined 4.8% YoY to $14.9 billion amid intense local flagship competition, and EU Digital Markets Act (DMA) fee adjustments reduced European App Store take-rate growth by ~110 bps.",
    },
    {
      id: "aapl_q3_14",
      citationTag: "[Transcript Q3 '26, ¶14]",
      speaker: "Kevan Parekh — CFO",
      sectionTitle: "Q3 Tone, Margins & Buybacks",
      content:
        "On the Q3 '26 call, management tone was cautious pending EU/China AI regulatory sign-off. Q3 gross margin printed at 46.2% under a 140 bps FX headwind, while share repurchases totaled $24.5 billion.",
    },
    {
      id: "aapl_10k_22",
      citationTag: "[10-K FY26, ¶22]",
      speaker: "Form 10-K Item 1A",
      sectionTitle: "Antitrust Risk Factors",
      content:
        "Ongoing DOJ and EU Commission antitrust proceedings cover App Store distribution and default search licensing (~$20.4 billion high-margin Services revenue in FY26). An adverse remedy could materially impact Services operating income.",
    },
  ],
  NVDA: [
    {
      id: "nvda_q4_5",
      citationTag: "[Transcript Q4 '26, ¶5]",
      speaker: "Jensen Huang — CEO",
      sectionTitle: "Blackwell Ultra Ramp & Guidance",
      content:
        "Q4 FY26 revenue surged 52% YoY to $44.8 billion led by Data Center ($40.1 billion). Q1 '27 revenue is guided at $47.5 billion (+/- 2%) with GAAP gross margin stabilizing around 73.0%–73.5%.",
    },
    {
      id: "nvda_q4_14",
      citationTag: "[Transcript Q4 '26, ¶14]",
      speaker: "Colette Kress — CFO",
      sectionTitle: "Red Flags — Concentration & Supply Commitments",
      content:
        "Two key risks: CoWoS/HBM4 purchase obligations rose to $34.2 billion, and the top four hyperscale cloud customers accounted for 47% of Data Center revenue in Q4 '26.",
    },
    {
      id: "nvda_q3_8",
      citationTag: "[Transcript Q3 '26, ¶8]",
      speaker: "Jensen Huang — CEO",
      sectionTitle: "Q3 vs Q4 Tone Shift",
      content:
        "In Q3 '26, management tone focused defensively on alleviating packaging bottlenecks; by Q4 '26, tone shifted constructively toward sovereign AI demand and enterprise inference monetization.",
    },
  ],
  MSFT: [
    {
      id: "msft_q4_12",
      citationTag: "[Transcript Q4 '26, ¶12]",
      speaker: "Amy Hood — CFO",
      sectionTitle: "Capex Surge & Margin Guidance",
      content:
        "Quarterly capex including finance leases reached $22.4 billion (TTM $81.6 billion), guided to $23.0–$24.0 billion next quarter. Intelligent Cloud gross margin is guided down 180 bps YoY on AI server depreciation.",
    },
    {
      id: "msft_q4_17",
      citationTag: "[Transcript Q4 '26, ¶17]",
      speaker: "Amy Hood — CFO",
      sectionTitle: "Red Flags — Power Bottlenecks & Depreciation",
      content:
        "Execution risks include utility power interconnect delays across three Tier-1 datacenter regions and rising depreciation expense reducing operating margin 95 bps sequentially to 44.1%.",
    },
    {
      id: "msft_q3_10",
      citationTag: "[Transcript Q3 '26, ¶10]",
      speaker: "Amy Hood — CFO",
      sectionTitle: "Q3 vs Q4 Management Tone",
      content:
        "In Q3 '26, management struck a defensive tone explaining $19.8B quarterly capex ROI; in Q4 '26, tone turned noticeably more confident as newly commissioned capacity drove RPO to $298 billion (+22% YoY).",
    },
  ],
  GOOGL: [
    {
      id: "googl_q4_5",
      citationTag: "[Transcript Q4 '26, ¶5]",
      speaker: "Sundar Pichai — CEO",
      sectionTitle: "Cloud Margin Expansion & Search",
      content:
        "Q4 '26 revenue reached $96.8 billion (+13.1% YoY), with Google Cloud surging 32% YoY to $13.6 billion at a 19.4% operating margin.",
    },
    {
      id: "googl_q4_12",
      citationTag: "[Transcript Q4 '26, ¶12]",
      speaker: "Anat Ashkenazi — CFO",
      sectionTitle: "Capex Guidance & Red Flags",
      content:
        "FY26 capex totaled $57.8 billion, guided to $62 billion in FY27 for custom TPU v7 clusters. Key red flags include DOJ Search remedies and 80 bps FY27 depreciation margin drag.",
    },
  ],
  US10Y: [
    {
      id: "us10y_fomc_4",
      citationTag: "[FOMC Minutes Q4 '26, ¶4]",
      speaker: "Federal Reserve — FOMC",
      sectionTitle: "Term Premium & Treasury Supply",
      content:
        "Participants noted 10-year Treasury yields reflected elevated fiscal issuance and persistent term premia even as core PCE eased toward 2.3% YoY.",
    },
    {
      id: "us10y_fomc_9",
      citationTag: "[FOMC Minutes Q4 '26, ¶9]",
      speaker: "Federal Reserve — FOMC",
      sectionTitle: "Red Flags & Guidance — Rate Path Tone",
      content:
        "Tone shifted from aggressive easing bias in Q3 '26 to patient, data-dependent guidance in Q4 '26, citing upside risks to services inflation and Treasury supply.",
    },
  ],
  EURUSD: [
    {
      id: "eur_ecb_5",
      citationTag: "[ECB Briefing Q4 '26, ¶5]",
      speaker: "Christine Lagarde — ECB",
      sectionTitle: "Policy Guidance & Tone Shift",
      content:
        "The ECB held the deposit facility rate at 2.50% as Eurozone core HICP cooled to 2.2%. Tone shifted from dovish in Q3 to neutral data-dependence in Q4.",
    },
    {
      id: "eur_ecb_14",
      citationTag: "[ECB Risk Assessment Q3 '26, ¶14]",
      speaker: "ECB Macro Desk",
      sectionTitle: "Red Flags — Industrial Contraction & Tariffs",
      content:
        "Downside risks center on German industrial production (-2.1% YoY), European natural gas premiums, and transatlantic trade tariff exposure.",
    },
  ],
  BTCUSDT: [
    {
      id: "btc_q4_6",
      citationTag: "[Digital Asset Quarterly Q4 '26, ¶6]",
      speaker: "Institutional Flows Desk",
      sectionTitle: "Spot ETF Flows & Guidance",
      content:
        "US spot Bitcoin ETFs absorbed $14.2 billion in Q4 '26 net inflows (vs $6.8 billion in Q3 '26), lifting total ETF holdings above 1.28 million BTC amid 0.83% annualized issuance.",
    },
    {
      id: "btc_q4_13",
      citationTag: "[Derivatives Risk Desk Q4 '26, ¶13]",
      speaker: "Derivatives Risk Desk",
      sectionTitle: "Red Flags — Leverage & Crowding",
      content:
        "Perpetual funding spiked above 24% annualized while CME Large Speculator net positioning crossed the 91st 52-week percentile, elevating liquidation fragility.",
    },
  ],
};

export async function getAllFilingsForSymbol(rawSymbol: string): Promise<LocalFilingParagraph[]> {
  const inst = resolveInstrument(rawSymbol);
  const userDocs: StoredFilingParagraph[] = await localDb.getUserFilings(inst.symbol);
  const mappedUser: LocalFilingParagraph[] = userDocs.map((d) => ({
    id: d.id,
    citationTag: d.citationTag,
    speaker: d.speaker,
    sectionTitle: d.sectionTitle,
    content: d.content,
  }));

  const seenTags = new Set(mappedUser.map((m) => m.citationTag));
  let base = SEED_FILINGS[inst.ticker];
  if (!base) {
    if (inst.category === "bonds") base = SEED_FILINGS.US10Y;
    else if (inst.category === "forex") base = SEED_FILINGS.EURUSD;
    else if (inst.category === "crypto") base = SEED_FILINGS.BTCUSDT;
    else {
      base = [
        {
          id: `${inst.ticker.toLowerCase()}_seed_1`,
          citationTag: `[Local Index '${inst.ticker}, ¶1]`,
          speaker: "Forecaster Local Index",
          sectionTitle: `${inst.symbol} Filing Index`,
          content: `Drop any PDF or TXT earnings transcript / 10-K for ${inst.symbol} into this drawer to index it locally in SQLite FTS5 for citation-locked Q&A.`,
        },
      ];
    }
  }
  return [...mappedUser, ...base.filter((b) => !seenTags.has(b.citationTag))];
}

export async function extractTextFromDroppedFile(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".txt") || name.endsWith(".md") || name.endsWith(".csv")) {
    return file.text();
  }
  const buf = await file.arrayBuffer();
  const raw = new TextDecoder("latin1").decode(buf);
  const parenthesized: string[] = [];
  const regex = /\(([^()\\]{4,240})\)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(raw)) !== null) {
    const cleaned = m[1].replace(/[^\x20-\x7E]/g, " ").trim();
    if (cleaned.length >= 6 && /[a-zA-Z]{3,}/.test(cleaned)) {
      parenthesized.push(cleaned);
    }
  }
  if (parenthesized.length >= 3) {
    return parenthesized.join("\n\n");
  }
  const fallback = raw.replace(/[^\x20-\x7E\n]/g, " ").replace(/\s{3,}/g, "\n\n").trim();
  return fallback.slice(0, 12000) || `Imported document ${file.name}.`;
}

function buildTerminalMetricClaims(
  question: string,
  ctx?: TerminalContextSnapshot | null
): AnalystClaim[] {
  if (!ctx) return [];
  const q = question.toLowerCase();
  const isBriefing =
    q.includes("briefing") ||
    q.includes("overview") ||
    q.includes("terminal") ||
    q.includes("summary") ||
    q.includes("everything");

  const claims: AnalystClaim[] = [];

  if (
    isBriefing ||
    q.includes("fair value") ||
    q.includes("valuation") ||
    q.includes("dcf") ||
    q.includes("ev/sales") ||
    q.includes("rule of 40") ||
    q.includes("piotroski") ||
    q.includes("yield")
  ) {
    if (ctx.valuation && ctx.valuation.compositeFairValue !== null) {
      const v = ctx.valuation;
      const compositeFv = ctx.valuation.compositeFairValue;
      const tags: string[] = [
        `[Valuation: ${v.verdict}]`,
        ...(v.dcfFv ? [`[DCF: $${v.dcfFv.toFixed(2)}]`] : []),
        ...(v.currentEvSales ? [`[EV/Sales: ${v.currentEvSales.toFixed(2)}x]`] : []),
        ...(v.ruleOf40 !== undefined ? [`[Rule of 40: ${v.ruleOf40.toFixed(1)}%]`] : []),
      ];
      claims.push({
        text: `${ctx.symbol} trades at $${ctx.price.toFixed(2)} vs. Composite Fair Value $${compositeFv.toFixed(2)} (${(v.mispricingPct ?? 0) >= 0 ? "+" : ""}${(v.mispricingPct ?? 0).toFixed(1)}%, ${v.verdict}). Quality: Piotroski ${v.piotroskiScore ?? "—"}/9, Altman Z ${v.altmanZ?.toFixed(2) ?? "—"}, Rule of 40 ${v.ruleOf40?.toFixed(1) ?? "—"}%, Shareholders Yield ${v.shareholdersYieldPct !== undefined ? `${v.shareholdersYieldPct >= 0 ? "+" : ""}${v.shareholdersYieldPct.toFixed(2)}%` : "—"}.`,
        citations: tags,
      });
    }
  }

  if (isBriefing || q.includes("seasonal") || q.includes("pattern") || q.includes("time machine")) {
    claims.push({
      text: `Seasonality (${ctx.seasonality.windowLabel}): ${ctx.seasonality.winRate30dPct.toFixed(0)}% historical win rate with ${ctx.seasonality.avgReturn30dPct >= 0 ? "+" : ""}${ctx.seasonality.avgReturn30dPct.toFixed(2)}% average return. Pattern & Time Machine rates ${ctx.pattern.robustnessStars.toFixed(1)}/5 stars (${ctx.pattern.direction}, ${ctx.pattern.bullishProbPct.toFixed(0)}% bullish odds, closest match ${ctx.pattern.closestMatchLabel}).`,
      citations: [
        `[Seasonality: ${ctx.seasonality.winRate30dPct.toFixed(0)}% Win]`,
        `[Pattern: ${ctx.pattern.robustnessStars.toFixed(1)}★]`,
      ],
    });
  }

  if (isBriefing || q.includes("mood") || q.includes("mmm") || q.includes("overbought") || q.includes("oversold") || q.includes("drawdown")) {
    const mmmSign = ctx.mood.mmmScore > 0 ? "+" : "";
    claims.push({
      text: `Market Mood Meter stands at ${mmmSign}${ctx.mood.mmmScore.toFixed(0)} (${ctx.mood.zone})${ctx.mood.activeDivergence ? ` with an active ${ctx.mood.activeDivergence}` : ""}. Current drawdown from ATH is ${ctx.mood.currentDrawdownPct.toFixed(2)}% (historical max ${ctx.mood.maxDrawdownPct.toFixed(2)}%).`,
      citations: [
        `[MMM: ${mmmSign}${ctx.mood.mmmScore.toFixed(0)}]`,
        `[Drawdown: ${ctx.mood.currentDrawdownPct.toFixed(1)}%]`,
      ],
    });
  }

  if (isBriefing || q.includes("cot") || q.includes("insider") || q.includes("smart money") || q.includes("news")) {
    const topNews = ctx.recentNews[0];
    claims.push({
      text: `Smart Money: COT (${ctx.smartMoney.cotCode}) reads ${ctx.smartMoney.cotSignal}; recent open-market filings show ${ctx.smartMoney.insiderBuysCount} Buy(s) and ${ctx.smartMoney.insiderSellsCount} Sell(s)${ctx.smartMoney.hasClusterBuy ? " including a Bullish Insider Cluster" : ""}.${topNews ? ` Latest headline (${topNews.impact} Impact): "${topNews.headline}".` : ""}`,
      citations: [
        `[COT: ${ctx.smartMoney.cotSignal}]`,
        `[Insiders: ${ctx.smartMoney.insiderBuysCount}B/${ctx.smartMoney.insiderSellsCount}S]`,
      ],
    });
  }

  return claims;
}

function rankParagraphs(
  question: string,
  filings: LocalFilingParagraph[]
): LocalFilingParagraph[] {
  const q = question.toLowerCase();
  if (/\b(2028|2029|2030|2031|2035|spacex|antarctica|lunar)\b/.test(q)) {
    return [];
  }

  const scored = filings
    .map((p) => {
      let score = 0;
      const hay = `${p.sectionTitle} ${p.speaker} ${p.content}`.toLowerCase();
      if ((q.includes("red") || q.includes("risk") || q.includes("flag")) && (hay.includes("risk") || hay.includes("red flag") || hay.includes("decline") || hay.includes("antitrust") || hay.includes("fragility"))) {
        score += 4;
      }
      if ((q.includes("tone") || q.includes("q3") || q.includes("q4")) && (hay.includes("tone") || hay.includes("q3") || hay.includes("q4"))) {
        score += 4;
      }
      if ((q.includes("guidance") || q.includes("capex") || q.includes("margin")) && (hay.includes("guide") || hay.includes("capex") || hay.includes("margin") || hay.includes("flows"))) {
        score += 4;
      }
      const words = q.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
      for (const w of words) {
        if (hay.includes(w)) score += 1.2;
      }
      return { p, score };
    })
    .filter((x) => x.score > 0.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  return scored.map((s) => s.p);
}

export async function askLocalOrByokAnalyst(
  rawSymbol: string,
  question: string,
  settings: AppSettings,
  terminalContext?: TerminalContextSnapshot | null
): Promise<AnalystResponse> {
  const qLower = question.toLowerCase();
  const isSpeculativeMissing = /\b(2028|2029|2030|2031|2035|spacex|antarctica|lunar)\b/.test(qLower);

  if (isSpeculativeMissing) {
    return {
      providerUsed: "Local SQLite FTS5 Guardrail",
      notDisclosed: true,
      claims: [],
    };
  }

  const filings = await getAllFilingsForSymbol(rawSymbol);
  const ftsHits = await localDb.searchFilingsFts(rawSymbol, question);
  const combinedPool: LocalFilingParagraph[] =
    ftsHits && ftsHits.length > 0
      ? [
          ...ftsHits.map((h) => ({
            id: h.id,
            citationTag: h.citationTag,
            speaker: h.speaker,
            sectionTitle: h.sectionTitle,
            content: h.content,
          })),
          ...filings.filter((f) => !ftsHits.some((h) => h.id === f.id)),
        ]
      : filings;

  const topHits = rankParagraphs(question, combinedPool);
  const terminalClaims = buildTerminalMetricClaims(question, terminalContext);

  if (topHits.length === 0 && terminalClaims.length === 0) {
    return {
      providerUsed: "Local SQLite FTS5 Guardrail",
      notDisclosed: true,
      claims: [],
    };
  }

  const systemPrompt =
    `You are a strict citation-locked financial research assistant for ${rawSymbol}. ` +
    `Answer ONLY using the provided filing excerpts and read-only Terminal Context JSON. ` +
    `Include exact inline citations such as [Transcript Q3 '26, ¶14], [Valuation: DCF], or [MMM: +48]. ` +
    `If a requested filing fact is absent from context, reply strictly with: "Not disclosed in indexed filings."`;

  const filingsContextText = topHits
    .map((f) => `${f.citationTag} (${f.speaker} — ${f.sectionTitle}): ${f.content}`)
    .join("\n\n");

  const terminalJsonText = terminalContext
    ? `\n\nREAD-ONLY TERMINAL CONTEXT JSON:\n${JSON.stringify(terminalContext, null, 2)}`
    : "";

  const fullContext = `${filingsContextText}${terminalJsonText}`.trim();

  if (settings.aiProvider === "ollama") {
    try {
      const base = (settings.ollamaUrl || "http://localhost:11434").replace(/\/+$/, "");
      const res = await fetch(`${base}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: settings.ollamaModel || "llama3.2",
          stream: false,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: `Context:\n${fullContext}\n\nQuestion: ${question}` },
          ],
        }),
      });
      if (!res.ok) throw new Error("Ollama failed");
      const data = (await res.json()) as { message?: { content?: string } };
      const text = (data.message?.content || "").trim();
      const matchedTags = [
        ...topHits.map((f) => f.citationTag).filter((tag) => text.includes(tag)),
        ...terminalClaims.flatMap((c) => c.citations).filter((tag) => text.includes(tag)),
      ];
      return {
        providerUsed: `Ollama (${settings.ollamaModel}) · Terminal + FTS5`,
        notDisclosed: text.toLowerCase().includes("not disclosed in indexed filings"),
        claims: [
          {
            text,
            citations:
              matchedTags.length > 0
                ? matchedTags
                : [topHits[0]?.citationTag ?? terminalClaims[0]?.citations[0] ?? "[Terminal Context]"],
          },
        ],
      };
    } catch {
      // Fallback cleanly to deterministic offline engine
    }
  }

  if (settings.aiProvider === "openai" && settings.apiKey.trim()) {
    try {
      const base = (settings.openaiBaseUrl || "https://api.openai.com/v1").replace(/\/+$/, "");
      const res = await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${settings.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: settings.openaiModel || "gpt-4o-mini",
          temperature: 0,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: `Context:\n${fullContext}\n\nQuestion: ${question}` },
          ],
        }),
      });
      if (!res.ok) throw new Error("BYOK failed");
      const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const text = (data.choices?.[0]?.message?.content || "").trim();
      const matchedTags = [
        ...topHits.map((f) => f.citationTag).filter((tag) => text.includes(tag)),
        ...terminalClaims.flatMap((c) => c.citations).filter((tag) => text.includes(tag)),
      ];
      return {
        providerUsed: `BYOK (${settings.openaiModel}) · Terminal + FTS5`,
        notDisclosed: text.toLowerCase().includes("not disclosed in indexed filings"),
        claims: [
          {
            text,
            citations:
              matchedTags.length > 0
                ? matchedTags
                : [topHits[0]?.citationTag ?? terminalClaims[0]?.citations[0] ?? "[Terminal Context]"],
          },
        ],
      };
    } catch {
      // Fallback cleanly
    }
  }

  const filingClaims: AnalystClaim[] = topHits.map((p) => ({
    text: `${p.sectionTitle} (${p.speaker}): ${p.content}`,
    citations: [p.citationTag],
  }));

  const mergedClaims = [...terminalClaims, ...filingClaims];
  return {
    providerUsed:
      terminalClaims.length > 0 && filingClaims.length > 0
        ? "Terminal Context + SQLite FTS5 RAG"
        : terminalClaims.length > 0
        ? "Terminal-Wide Quant Context"
        : ftsHits && ftsHits.length > 0
        ? "Local SQLite FTS5 Index"
        : "Local Citation-Locked RAG",
    notDisclosed: false,
    claims: mergedClaims,
  };
}
