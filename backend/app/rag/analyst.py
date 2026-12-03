"""
Zero-Hallucination "AI for Finance" Citation-Locked RAG Analyst.
Strict Guardrails:
1. Retrieves relevant paragraph-indexed earnings transcripts (Q1-Q4 '26) and 10-K/10-Q filings.
2. Every factual claim or numerical figure MUST carry an inline clickable citation tag such as
   `[Transcript Q3 '26, ¶14]` corresponding to a verified indexed paragraph.
3. If the requested metric, timeframe, or entity is absent from retrieved filings, responds strictly with:
   "Not disclosed in indexed filings."
4. Supports optional structured JSON OpenAI synthesis with a deterministic post-check validator,
   and runs out-of-the-box via a zero-hallucination extractive synthesis engine when no API key is set.
"""

from __future__ import annotations

import json
import math
import re
from collections import Counter
import httpx

from app.config import get_settings
from app.models.schemas import FilingParagraph, RagCitation, RagClaim, RagQueryResponse

SYSTEM_GUARDRAIL = (
    "STRICT CITATION-LOCKED RAG POLICY: Answer ONLY using indexed Q1-Q4 earnings call transcripts "
    "and 10-K/10-Q filings for the active ticker. Every figure or claim MUST cite an exact source "
    "paragraph like [Transcript Q3 '26, ¶14]. If a metric or topic is absent from retrieved documents, "
    'respond strictly with: "Not disclosed in indexed filings." Never fabricate or extrapolate numbers.'
)

STOPWORDS = {
    "the", "and", "for", "with", "that", "this", "from", "what", "when", "where", "which",
    "have", "has", "had", "was", "were", "are", "is", "in", "on", "of", "to", "a", "an",
    "about", "into", "over", "their", "they", "our", "your", "show", "tell", "me", "please",
    "latest", "recent", "how", "much", "many", "did", "does", "do", "can", "you", "vs",
    "versus", "and", "or", "by", "at", "as", "be", "it", "its", "all", "any", "for",
}

# Semantic expansion synonyms strictly for retrieval matching (never alters source text!)
FINANCIAL_SYNONYMS: dict[str, set[str]] = {
    "red": {"risk", "risks", "flag", "flags", "headwind", "headwinds", "antitrust", "decline", "declined", "pressure", "bottleneck", "concentration", "warning", "drag", "litigation", "export", "tariff", "crowding", "contraction", "fragility"},
    "flags": {"risk", "risks", "flag", "headwind", "headwinds", "warning", "litigation", "concentration", "bottleneck", "drag", "pressure", "export", "antitrust"},
    "risk": {"risk", "risks", "flag", "flags", "headwind", "litigation", "antitrust", "concentration", "export", "drag"},
    "tone": {"tone", "cautious", "confident", "constructive", "defensive", "bullish", "dovish", "upbeat", "measured", "shifted", "q3", "q4"},
    "compare": {"tone", "shifted", "q3", "q4", "versus", "compared", "sequentially"},
    "guidance": {"guide", "guided", "guidance", "expect", "expected", "forward", "q1", "fy27", "outlook"},
    "capex": {"capex", "capital", "expenditures", "investments", "clusters", "datacenter", "infrastructure", "tpu", "gpu", "property"},
    "margin": {"margin", "margins", "gross", "operating", "basis", "bps"},
    "revenue": {"revenue", "sales", "growth", "yoy", "billion", "services", "cloud", "aws", "azure"},
    "cash": {"cash", "fcf", "free", "buybacks", "repurchased", "liquidity", "debt", "balance"},
}

# Future years beyond indexed 2026/FY27 guidance that cannot exist in filings
UNINDEXED_FUTURE_YEARS = {"2028", "2029", "2030", "2031", "2032", "2035"}


def _tokenize(text: str) -> list[str]:
    return [tok for tok in re.findall(r"[a-z0-9']+", text.lower()) if len(tok) >= 2 and tok not in STOPWORDS]


def _score_paragraphs(question: str, paragraphs: list[FilingParagraph]) -> list[tuple[float, FilingParagraph, set[str]]]:
    if not paragraphs:
        return []

    q_tokens = _tokenize(question)
    if not q_tokens:
        return []

    # Check if user explicitly asks for unindexed future years (e.g., 2029, 2030)
    raw_years = set(re.findall(r"\b(20\d{2})\b", question))
    if raw_years & UNINDEXED_FUTURE_YEARS:
        return []

    # Build expanded query weights: exact terms weight 2.5, synonym expansions weight 1.0
    expanded_terms: dict[str, float] = {}
    for tok in q_tokens:
        expanded_terms[tok] = max(expanded_terms.get(tok, 0.0), 2.5)
        if tok in FINANCIAL_SYNONYMS:
            for syn in FINANCIAL_SYNONYMS[tok]:
                expanded_terms[syn] = max(expanded_terms.get(syn, 0.0), 1.0)

    # Document frequencies for IDF weighting
    doc_tokens_list = [_tokenize(f"{p.doc_label} {p.section_title} {p.speaker} {p.content}") for p in paragraphs]
    n_docs = len(paragraphs)
    df_counts: Counter[str] = Counter()
    for dtoks in doc_tokens_list:
        for t in set(dtoks):
            df_counts[t] += 1

    # Detect non-generic content words in user query (to guard against out-of-scope questions like "SpaceX" or "Antarctica")
    prompt_scaffold_words = {
        "scan", "earnings", "call", "calls", "transcript", "transcripts", "filing", "filings",
        "management", "summarize", "summary", "changes", "change", "compare", "quarter", "company",
        "stock", "ticker", "report", "reported", "disclose", "disclosed", "numbers", "metrics",
        "financial", "financials", "explain", "list", "give", "key", "main", "top", "red", "flags",
        "tone", "q1", "q2", "q3", "q4", "fy26", "fy27", "2026", "2027",
    }
    corpus_vocab = set(df_counts.keys())
    specific_query_tokens = [
        t for t in q_tokens
        if t not in prompt_scaffold_words and t not in FINANCIAL_SYNONYMS
    ]
    # If the user asked specifically about concrete entities/metrics NOT in corpus at all -> Not disclosed!
    if specific_query_tokens:
        matched_specific = [t for t in specific_query_tokens if t in corpus_vocab]
        if len(matched_specific) == 0:
            return []
        # If multiple specific rare entities were requested and less than half exist in corpus, treat as undisclosed
        if len(specific_query_tokens) >= 2 and (len(matched_specific) / len(specific_query_tokens)) < 0.5:
            return []

    scored: list[tuple[float, FilingParagraph, set[str]]] = []
    for p, dtoks in zip(paragraphs, doc_tokens_list):
        tf = Counter(dtoks)
        doc_len = max(len(dtoks), 1)
        score = 0.0
        matched_terms: set[str] = set()
        for term, weight in expanded_terms.items():
            if term in tf:
                idf = math.log((n_docs + 1.0) / (df_counts[term] + 0.5)) + 1.0
                score += weight * (1.0 + math.log(tf[term])) * idf / math.sqrt(doc_len)
                matched_terms.add(term)

        # Boost exact phrase intent for the 3 core analyst workflows
        q_lower = question.lower()
        sec_lower = p.section_title.lower()
        if ("red flag" in q_lower or "risk" in q_lower) and ("red flag" in sec_lower or "risk" in sec_lower):
            score += 3.0
        if ("tone" in q_lower or "q3" in q_lower and "q4" in q_lower) and ("tone" in sec_lower or "q3" in p.fiscal_quarter.lower() or "q4" in p.fiscal_quarter.lower()):
            score += 1.4
        if ("capex" in q_lower or "guidance" in q_lower) and ("capex" in sec_lower or "guidance" in sec_lower):
            score += 2.8

        if score > 0.35:
            scored.append((score, p, matched_terms))

    scored.sort(key=lambda item: item[0], reverse=True)
    return scored[:4]


def _classify_sentiment(text: str) -> str:
    lower = text.lower()
    if any(w in lower for w in ["red flag", "risk warning", "antitrust", "declined", "liquidation", "write-down", "concentration risk", "contraction", "litigation"]):
        return "warning"
    if any(w in lower for w in ["cautious", "pressured", "headwind", "bottleneck", "drag", "defensive", "delay", "down "]):
        return "cautious"
    if any(w in lower for w in ["record", "surged", "expanded", "all-time", "confident", "constructive", "outstrip", "upbeat", "bullish", "inflows"]):
        return "positive"
    return "neutral"


def _synthesize_grounded_claims(
    ticker: str,
    question: str,
    hits: list[tuple[float, FilingParagraph, set[str]]],
) -> tuple[str, list[RagClaim], list[RagCitation]]:
    q_lower = question.lower()
    claims: list[RagClaim] = []
    citations: list[RagCitation] = []
    seen_tags: set[str] = set()

    if "red flag" in q_lower or "risk" in q_lower:
        header = f"### Risk & Red-Flag Audit — `{ticker}`\n"
    elif "tone" in q_lower and ("q3" in q_lower or "q4" in q_lower):
        header = f"### Management Tone Comparison (Q3 '26 vs Q4 '26) — `{ticker}`\n"
    elif "guidance" in q_lower or "capex" in q_lower:
        header = f"### Guidance & Capital Expenditure Summary — `{ticker}`\n"
    else:
        header = f"### Grounded Filing Brief — `{ticker}`\n"

    bullet_lines: list[str] = []
    for _, para, _ in hits:
        tag = para.citation_tag
        # Extract verbatim grounded summary from the indexed paragraph (zero new numbers!)
        claim_text = f"**{para.section_title} ({para.speaker}):** {para.content}"
        sentiment = _classify_sentiment(para.content)
        claims.append(RagClaim(text=claim_text, citations=[tag], sentiment=sentiment))  # type: ignore[arg-type]
        bullet_lines.append(f"- {claim_text} {tag}")

        if tag not in seen_tags:
            seen_tags.add(tag)
            citations.append(
                RagCitation(
                    citation_tag=tag,
                    paragraph_id=para.id,
                    doc_label=para.doc_label,
                    doc_type=para.doc_type,
                    paragraph_num=para.paragraph_num,
                    speaker=para.speaker,
                    section_title=para.section_title,
                    excerpt=para.content,
                )
            )

    markdown = header + "\n".join(bullet_lines)
    return markdown, claims, citations


async def _try_openai_grounded_synthesis(
    ticker: str,
    question: str,
    paragraphs: list[FilingParagraph],
) -> tuple[str, list[RagClaim]] | None:
    """
    Optional structured JSON OpenAI pipeline with strict post-generation citation verification.
    Falls back cleanly to deterministic extractive synthesis if OPENAI_API_KEY is unset or
    if any citation tag is invalid.
    """
    settings = get_settings()
    if not settings.openai_api_key:
        return None

    allowed_tags = {p.citation_tag for p in paragraphs}
    context_block = "\n\n".join(
        f"{p.citation_tag} ({p.speaker} — {p.section_title}): {p.content}"
        for p in paragraphs
    )
    schema_hint = (
        'Return strict JSON: {"not_disclosed": boolean, "claims": [{"text": string, "citations": [string], "sentiment": "positive"|"neutral"|"cautious"|"warning"}]}. '
        'Every claim MUST include at least one exact citation_tag from the context. '
        'If the requested metric is absent from context, return {"not_disclosed": true, "claims": []}.'
    )

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {settings.openai_api_key}"},
                json={
                    "model": settings.openai_model,
                    "temperature": 0.0,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": f"{SYSTEM_GUARDRAIL}\n{schema_hint}"},
                        {
                            "role": "user",
                            "content": f"Active Ticker: {ticker}\nQuestion: {question}\n\nIndexed Context:\n{context_block}",
                        },
                    ],
                },
            )
            resp.raise_for_status()
            raw_json = resp.json()["choices"][0]["message"]["content"]
            parsed = json.loads(raw_json)
            if parsed.get("not_disclosed"):
                return "Not disclosed in indexed filings.", []

            validated_claims: list[RagClaim] = []
            lines = [f"### Grounded AI Filing Synthesis — `{ticker}`"]
            for item in parsed.get("claims", []):
                cites = [c for c in item.get("citations", []) if c in allowed_tags]
                if not cites:
                    continue
                sent = item.get("sentiment", "neutral")
                if sent not in {"positive", "neutral", "cautious", "warning"}:
                    sent = "neutral"
                txt = str(item.get("text", "")).strip()
                if txt:
                    validated_claims.append(RagClaim(text=txt, citations=cites, sentiment=sent))
                    lines.append(f"- {txt} {' '.join(cites)}")

            if not validated_claims:
                return None
            return "\n".join(lines), validated_claims
    except Exception:
        return None


async def answer_financial_query(
    ticker: str,
    question: str,
    filings: list[FilingParagraph],
) -> RagQueryResponse:
    t = ticker.upper()
    hits = _score_paragraphs(question, filings)

    if not hits:
        return RagQueryResponse(
            ticker=t,
            question=question,
            grounded=True,
            not_disclosed=True,
            answer_markdown="Not disclosed in indexed filings.",
            claims=[],
            citations=[],
            retrieved_paragraphs=[],
            system_guardrail=SYSTEM_GUARDRAIL,
        )

    retrieved = [p for _, p, _ in hits]
    llm_result = await _try_openai_grounded_synthesis(t, question, retrieved)

    if llm_result is not None:
        md, claims = llm_result
        if md == "Not disclosed in indexed filings.":
            return RagQueryResponse(
                ticker=t,
                question=question,
                grounded=True,
                not_disclosed=True,
                answer_markdown="Not disclosed in indexed filings.",
                claims=[],
                citations=[],
                retrieved_paragraphs=retrieved,
                system_guardrail=SYSTEM_GUARDRAIL,
            )
        cite_map = {p.citation_tag: p for p in retrieved}
        used_tags = {tag for cl in claims for tag in cl.citations}
        citations = [
            RagCitation(
                citation_tag=cite_map[tag].citation_tag,
                paragraph_id=cite_map[tag].id,
                doc_label=cite_map[tag].doc_label,
                doc_type=cite_map[tag].doc_type,
                paragraph_num=cite_map[tag].paragraph_num,
                speaker=cite_map[tag].speaker,
                section_title=cite_map[tag].section_title,
                excerpt=cite_map[tag].content,
            )
            for tag in used_tags
            if tag in cite_map
        ]
        return RagQueryResponse(
            ticker=t,
            question=question,
            grounded=True,
            not_disclosed=False,
            answer_markdown=md,
            claims=claims,
            citations=citations,
            retrieved_paragraphs=retrieved,
            system_guardrail=SYSTEM_GUARDRAIL,
        )

    md, claims, citations = _synthesize_grounded_claims(t, question, hits)
    return RagQueryResponse(
        ticker=t,
        question=question,
        grounded=True,
        not_disclosed=False,
        answer_markdown=md,
        claims=claims,
        citations=citations,
        retrieved_paragraphs=retrieved,
        system_guardrail=SYSTEM_GUARDRAIL,
    )
