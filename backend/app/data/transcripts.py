"""
Paragraph-indexed earnings transcripts (Q1-Q4 '26) and 10-K/10-Q filings for strictly grounded RAG.
Every paragraph has a deterministic doc_label, paragraph_num, speaker, section_title, and citation_tag.
"""

from __future__ import annotations
from app.models.schemas import FilingParagraph


def _p(
    ticker: str,
    doc_type: str,
    doc_label: str,
    fiscal_quarter: str,
    paragraph_num: int,
    speaker: str,
    section_title: str,
    published_at: str,
    content: str,
) -> FilingParagraph:
    tag = f"[{doc_label}, ¶{paragraph_num}]"
    pid = f"{ticker.upper()}_{doc_label.replace(' ', '_').replace(chr(39), '')}_p{paragraph_num}"
    return FilingParagraph(
        id=pid,
        ticker=ticker.upper(),
        doc_type=doc_type,  # type: ignore[arg-type]
        doc_label=doc_label,
        fiscal_quarter=fiscal_quarter,
        paragraph_num=paragraph_num,
        citation_tag=tag,
        speaker=speaker,
        section_title=section_title,
        published_at=published_at,
        content=content,
    )


def build_indexed_filings() -> dict[str, list[FilingParagraph]]:
    filings: dict[str, list[FilingParagraph]] = {
        "AAPL": [
            _p(
                "AAPL", "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 4,
                "Tim Cook — CEO", "Opening Remarks & Revenue Mix", "2026-10-30",
                "Apple delivered record Q4 fiscal 2026 revenue of $102.4 billion, up 8.2% year-over-year, driven by Services reaching an all-time quarterly high of $27.8 billion (+13.4% YoY) and iPhone 18 Pro adoption across North America and Europe. Management tone shifted noticeably more constructive on multi-year Apple Intelligence upgrade cycles compared to Q3."
            ),
            _p(
                "AAPL", "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 9,
                "Kevan Parekh — CFO", "Gross Margin & Guidance", "2026-10-30",
                "Company gross margin expanded to 46.9% in Q4 '26, up 70 basis points sequentially, with Services gross margin holding at 74.6% and Products gross margin at 37.1%. For Q1 fiscal 2027 (holiday quarter), we guide total revenue growth of 6% to 8% year-over-year and gross margin between 46.5% and 47.5%."
            ),
            _p(
                "AAPL", "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 12,
                "Kevan Parekh — CFO", "Capex & Private Cloud Compute", "2026-10-30",
                "Full-year FY26 capital expenditures totaled $12.8 billion, up 29% from $9.9 billion in FY25, reflecting targeted buildout of Apple Silicon Private Cloud Compute clusters. We expect FY27 capex to step up moderately to approximately $14.5 billion while preserving free cash flow conversion above 98% of net income."
            ),
            _p(
                "AAPL", "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 16,
                "Kevan Parekh — CFO", "Red Flags — Greater China & Regulatory Headwinds", "2026-10-30",
                "We flag two ongoing risk areas: Greater China revenue declined 4.8% year-over-year to $14.9 billion amid intense local flagship competition and slower enterprise refresh, and European Digital Markets Act (DMA) fee structure adjustments reduced App Store take-rate growth in the EU by roughly 110 basis points."
            ),
            _p(
                "AAPL", "TRANSCRIPT", "Transcript Q3 '26", "Q3 '26", 7,
                "Tim Cook — CEO", "Q3 Tone & AI Rollout Pacing", "2026-07-31",
                "In Q3 fiscal 2026, revenue grew 5.1% year-over-year to $91.2 billion. Our tone on the Q3 call remained measured and cautious regarding near-term smartphone replacement elasticity, as localized Apple Intelligence features in the EU and China awaited final regulatory sign-off."
            ),
            _p(
                "AAPL", "TRANSCRIPT", "Transcript Q3 '26", "Q3 '26", 14,
                "Kevan Parekh — CFO", "Q3 Margins, FX & Component Cost Pressures", "2026-07-31",
                "Q3 '26 gross margin printed at 46.2%, pressured by a 140 basis point foreign exchange headwind and elevated high-bandwidth memory (HBM/LPDDR5X) wafer pricing. Capital expenditures in Q3 were $3.1 billion, and we repurchased $24.5 billion of common stock during the quarter."
            ),
            _p(
                "AAPL", "10-K", "10-K FY26", "FY26", 22,
                "Form 10-K Item 1A", "Risk Factors & Antitrust Litigation", "2026-11-01",
                "Item 1A Risk Factors: The Company remains subject to ongoing antitrust proceedings with the U.S. Department of Justice and EU Commission regarding App Store distribution terms and default search licensing arrangements, which contributed approximately $20.4 billion in high-margin Services licensing revenue in FY26. An adverse remedy could materially impact Services operating income."
            ),
            _p(
                "AAPL", "10-K", "10-K FY26", "FY26", 31,
                "Form 10-K Item 7", "Liquidity, Buybacks & Balance Sheet", "2026-11-01",
                "FY26 operating cash flow reached $124.6 billion and free cash flow totaled $111.8 billion. Cash, cash equivalents, and marketable securities stood at $67.4 billion against $96.2 billion in total term debt. Diluted share count declined 2.6% YoY to 15.08 billion shares following $94.0 billion in share repurchases."
            ),
        ],
        "NVDA": [
            _p(
                "NVDA", "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 5,
                "Jensen Huang — CEO", "Blackwell Ultra & Rubin Ramp", "2026-11-19",
                "Q4 fiscal 2026 revenue surged to $44.8 billion, up 52% year-over-year and 11% sequentially, led by Data Center revenue of $40.1 billion. Demand for Blackwell Ultra rack-scale NVL72 systems continues to outstrip supply through mid-2027, with Rubin architecture tape-outs tracking on schedule."
            ),
            _p(
                "NVDA", "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 11,
                "Colette Kress — CFO", "Gross Margin Normalization & Guidance", "2026-11-19",
                "GAAP gross margin came in at 73.4% in Q4 '26, down 160 basis points from 75.0% in Q3 '26 due to higher liquid-cooled rack integration costs and initial Rubin packaging ramps. For Q1 '27, we guide revenue of $47.5 billion (+/- 2%) and GAAP gross margin stabilizing around 73.0% to 73.5%."
            ),
            _p(
                "NVDA", "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 14,
                "Colette Kress — CFO", "Capex, Supply Commitments & Red Flags", "2026-11-19",
                "Two risk factors require investor attention: first, purchase obligations and CoWoS/HBM4 supply prepayments rose sharply to $34.2 billion, increasing working-capital commitment; second, our top four hyperscale cloud customers accounted for 47% of total Data Center revenue in Q4 '26, creating notable customer concentration risk."
            ),
            _p(
                "NVDA", "TRANSCRIPT", "Transcript Q3 '26", "Q3 '26", 8,
                "Jensen Huang — CEO", "Q3 Management Tone vs Q4", "2026-08-26",
                "In Q3 '26, management tone was overwhelmingly focused on alleviating Blackwell packaging bottlenecks and reassuring analysts on yield recovery. By Q4 '26, tone shifted decisively from supply-constraint firefighting to sovereign AI pipeline expansion and enterprise inference monetization."
            ),
            _p(
                "NVDA", "TRANSCRIPT", "Transcript Q3 '26", "Q3 '26", 14,
                "Colette Kress — CFO", "Q3 Capex & China Export Impact", "2026-08-26",
                "Q3 '26 revenue was $40.3 billion with GAAP gross margin of 75.0%. Capital expenditures in Q3 were $1.28 billion for internal AI supercomputing clusters. China Data Center sales fell to 6.1% of total Data Center revenue under tightened U.S. export controls, down from 19% two years prior."
            ),
            _p(
                "NVDA", "10-Q", "10-Q Q3 '26", "Q3 '26", 19,
                "Form 10-Q Note 12", "Inventory & Customer Concentration Risk", "2026-08-28",
                "Inventories increased 24% sequentially to $11.4 billion as the Company staged next-generation rack assemblies. Export licensing restrictions remain subject to abrupt modification and could result in inventory write-downs on China-specific accelerators."
            ),
            _p(
                "NVDA", "10-K", "10-K FY26", "FY26", 28,
                "Form 10-K Item 7", "Full-Year Cash Generation", "2026-11-24",
                "FY26 full-year revenue reached $161.5 billion, operating income $101.7 billion (63.0% operating margin), and free cash flow $89.4 billion after $4.9 billion in capital expenditures. Cash and marketable securities totaled $48.6 billion against $8.5 billion in long-term debt."
            ),
        ],
        "MSFT": [
            _p(
                "MSFT", "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 6,
                "Satya Nadella — CEO", "Azure AI Acceleration & Copilot Adoption", "2026-10-28",
                "Microsoft reported Q4 calendar / FY27 Q1-equivalent revenue of $72.6 billion, up 14.2% year-over-year. Azure and other cloud services grew 34% in constant currency, with AI workloads contributing 13 percentage points of Azure growth as Microsoft 365 Copilot surpassed 28 million paid enterprise seats."
            ),
            _p(
                "MSFT", "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 12,
                "Amy Hood — CFO", "Capex Surge & Margin Guidance", "2026-10-28",
                "Quarterly capital expenditures including finance leases reached $22.4 billion in Q4 '26, bringing trailing twelve-month capex to $81.6 billion as we expand GPU clusters and power-secured datacenter campuses. We guide next-quarter capex modestly higher to $23.0–$24.0 billion and Intelligent Cloud gross margin down 180 basis points YoY due to higher AI server depreciation."
            ),
            _p(
                "MSFT", "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 17,
                "Amy Hood — CFO", "Red Flags — Depreciation Drag & Power Bottlenecks", "2026-10-28",
                "Key execution risks include utility power interconnect delays across three Tier-1 datacenter regions and rising depreciation expense from our six-year server useful-life pool, which reduced operating margin by 95 basis points sequentially to 44.1%."
            ),
            _p(
                "MSFT", "TRANSCRIPT", "Transcript Q3 '26", "Q3 '26", 10,
                "Amy Hood — CFO", "Q3 Tone & Capex Efficiency", "2026-07-29",
                "On the Q3 '26 call, management struck a more defensive tone defending the ROI timeline on $19.8 billion in quarterly capex while noting temporary Azure capacity constraints limited growth to 31%. In Q4 '26, tone turned noticeably more confident as newly commissioned capacity converted directly into contracted RPO of $298 billion (+22% YoY)."
            ),
            _p(
                "MSFT", "TRANSCRIPT", "Transcript Q3 '26", "Q3 '26", 14,
                "Satya Nadella — CEO", "Enterprise Software Seat Expansion", "2026-07-29",
                "Q3 '26 revenue totaled $68.4 billion with operating margin of 45.0% and free cash flow of $21.9 billion. Commercial bookings grew 18% in constant currency, though seat expansion in SMB remained muted."
            ),
            _p(
                "MSFT", "10-K", "10-K FY26", "FY26", 24,
                "Form 10-K Item 7", "FY26 Financial Summary & Free Cash Flow", "2026-08-05",
                "FY26 total revenue was $276.4 billion, net income $98.1 billion, operating cash flow $134.8 billion, and free cash flow $78.2 billion after $56.6 billion in cash additions to property and equipment. Long-term debt stood at $42.9 billion versus $78.4 billion in cash and short-term investments."
            ),
        ],
        "GC=F": [
            _p(
                "GC=F", "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 4,
                "World Gold Council — Research Desk", "Central Bank Demand & Q4 Physical Flows", "2026-11-12",
                "Global central bank net gold purchases totaled 248 tonnes in Q3 '26 and tracked 265 tonnes in Q4 '26, keeping full-year 2026 official-sector buying on pace for 1,040 tonnes—the fourth consecutive year above 1,000 tonnes. Spot and COMEX Gold futures averaged $2,640/oz during Q4."
            ),
            _p(
                "GC=F", "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 11,
                "Macro Rates Desk", "Real Yields, Fed Guidance & ETF Inflows", "2026-11-12",
                "Western physically backed gold ETFs recorded $9.4 billion of net inflows across Q3–Q4 '26 as U.S. 10-year TIPS real yields eased from 2.15% to 1.68%. Forward rate guidance implies 50 bps of additional easing over the next 12 months, historically supportive for Dec–Feb gold seasonality."
            ),
            _p(
                "GC=F", "TRANSCRIPT", "Transcript Q3 '26", "Q3 '26", 14,
                "Commodities Risk Desk", "Red Flags — Speculative Crowding & Jewellery Elasticity", "2026-08-18",
                "Primary risks for Gold futures include high CFTC Large Speculator net-long positioning nearing the 86th 52-week percentile and an 11% YoY contraction in Indian and Chinese retail jewellery tonnage triggered by record local-currency prices. Tone shifted from cautious in Q3 on ETF outflows to constructive in Q4 as Western ETF flows reversed positive."
            ),
            _p(
                "GC=F", "10-Q", "10-Q Q3 '26", "Q3 '26", 9,
                "Mine Supply Quarterly Report", "Global Mine Supply & AISC Costs", "2026-09-02",
                "Global mined gold supply grew just 1.4% YoY to 934 tonnes in Q3 '26, while industry-average All-In Sustaining Costs (AISC) climbed 6.2% YoY to $1,425/oz, providing an elevated fundamental production cost floor."
            ),
        ],
        "EURUSD": [
            _p(
                "EURUSD", "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 5,
                "ECB Press Conference — Christine Lagarde", "Policy Rate & Inflation Convergence", "2026-10-29",
                "The ECB Governing Council held the deposit facility rate steady at 2.50% in Q4 '26 after cumulative cuts earlier in the year, noting Eurozone core HICP inflation cooled to 2.2% YoY. Management tone shifted from overtly dovish in Q3 to data-dependent neutral in Q4 as services wage growth stabilized at 3.4%."
            ),
            _p(
                "EURUSD", "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 12,
                "Macro FX Strategy Briefing", "Rate Differential & Guidance", "2026-11-15",
                "The U.S.–Germany 2-year sovereign yield spread narrowed 28 basis points in Q4 '26 to 142 bps, supporting EURUSD recovery toward 1.0845. CFTC Commercial Hedgers hold an 88th-percentile net-long position in CME Euro FX (`6E=F`), signaling institutional accumulation."
            ),
            _p(
                "EURUSD", "TRANSCRIPT", "Transcript Q3 '26", "Q3 '26", 14,
                "ECB Macro Risk Assessment", "Red Flags — German Manufacturing & Tariff Exposure", "2026-07-24",
                "Key downside risks for the Euro include stagnant German industrial production (-2.1% YoY), elevated European industrial natural gas premiums relative to U.S. Henry Hub, and potential transatlantic trade tariff escalations weighing on Eurozone export growth."
            ),
        ],
        "BTCUSD": [
            _p(
                "BTCUSD", "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 6,
                "Digital Asset Institutional Quarterly", "Spot ETF Flows & Corporate Treasury Adoption", "2026-11-18",
                "U.S. spot Bitcoin ETFs attracted $14.2 billion in net inflows during Q4 '26 (up from $6.8 billion in Q3 '26), lifting total ETF holdings above 1.28 million BTC. Post-halving annualized issuance sits at 0.83%, creating structural spot supply tightness."
            ),
            _p(
                "BTCUSD", "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 13,
                "On-Chain & Derivatives Risk Desk", "Red Flags — Leverage & Funding Rates", "2026-11-18",
                "Risk warning: Perpetual futures annualized funding rates spiked above 24% and CME Bitcoin futures Large Speculator net positioning crossed the 91st 52-week percentile, flagging elevated near-term liquidation fragility if spot ETF flows pause."
            ),
            _p(
                "BTCUSD", "TRANSCRIPT", "Transcript Q3 '26", "Q3 '26", 14,
                "Digital Asset Institutional Quarterly", "Q3 Tone & Miner Capex", "2026-08-20",
                "In Q3 '26, institutional tone was cautious amid summer liquidity compression and sovereign seized-coin overhangs, with average miner all-in hashcost near $58,400/BTC. By Q4 '26, tone shifted sharply bullish on sovereign reserve discussions and rising global M2 liquidity."
            ),
        ],
        "GOOGL": [
            _p(
                "GOOGL", "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 5,
                "Sundar Pichai — CEO", "Search AI Overviews & Cloud Margin Expansion", "2026-10-29",
                "Alphabet delivered Q4 '26 revenue of $96.8 billion (+13.1% YoY), with Google Cloud revenue surging 32% YoY to $13.6 billion and Cloud operating margin expanding to 19.4%. Search & Other grew 11.8% YoY as AI Overviews monetized at parity with traditional commercial queries."
            ),
            _p(
                "GOOGL", "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 12,
                "Anat Ashkenazi — CFO", "Capex Guidance & Red Flags", "2026-10-29",
                "Q4 '26 capex was $15.4 billion (FY26 total $57.8 billion), guided toward $62 billion in FY27 for custom TPU v7 clusters. Risk factors include ongoing DOJ Search distribution remedies and rising depreciation expense expected to weigh 80 bps on FY27 operating margin."
            ),
            _p(
                "GOOGL", "TRANSCRIPT", "Transcript Q3 '26", "Q3 '26", 14,
                "Anat Ashkenazi — CFO", "Q3 Cost Discipline & Tone Comparison", "2026-07-28",
                "In Q3 '26, revenue grew 12.0% to $89.4 billion with operating margin at 32.1%. Tone improved from cautious on DOJ headline overhang in Q3 to confident in Q4 as Cloud backlog jumped 27% YoY to $98.2 billion."
            ),
        ],
        "AMZN": [
            _p(
                "AMZN", "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 6,
                "Andy Jassy — CEO", "AWS Acceleration & Retail Robotics", "2026-10-31",
                "Amazon generated Q4 '26 revenue of $178.4 billion (+11.4% YoY) and operating income of $19.6 billion (11.0% margin). AWS revenue reached $31.2 billion (+21.5% YoY) at a 36.8% operating margin as Trainium3 custom silicon cut inference cost per token by 38%."
            ),
            _p(
                "AMZN", "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 14,
                "Brian Olsavsky — CFO", "Capex Guidance & Red Flags", "2026-10-31",
                "FY26 capital investments reached $76.5 billion, predominantly for AWS AI infrastructure and Project Kuiper satellite deployment. Red flags include Project Kuiper pre-commercial operating drag of $2.1 billion annually and consumer trade-down pressure in discretionary European retail."
            ),
            _p(
                "AMZN", "TRANSCRIPT", "Transcript Q3 '26", "Q3 '26", 11,
                "Brian Olsavsky — CFO", "Q3 Fulfillment Efficiency & Tone", "2026-08-01",
                "Q3 '26 North America retail operating margin expanded to 6.4% via regionalized fulfillment. Tone stepped up from balanced in Q3 to distinctly upbeat in Q4 on accelerating AWS enterprise migrations and high-margin advertising growth (+19% YoY)."
            ),
        ],
        "AMD": [
            _p(
                "AMD", "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 7,
                "Lisa Su — CEO", "MI350X Data Center Ramp & Guidance", "2026-11-03",
                "AMD posted Q4 '26 revenue of $8.4 billion (+24% YoY), led by Data Center GPU revenue of $2.9 billion on MI350X volume shipments. Q1 '27 revenue is guided at $8.6 billion (+/- $300M) with non-GAAP gross margin expanding to 54.5%."
            ),
            _p(
                "AMD", "TRANSCRIPT", "Transcript Q3 '26", "Q3 '26", 14,
                "Jean Hu — CFO", "Red Flags — Embedded Recovery & Capex", "2026-08-04",
                "Red flags highlighted in Q3–Q4 '26 include slower-than-expected Embedded FPGA inventory digestion (-9% YoY in Q3) and intense GPU pricing competition against incumbent CUDA ecosystems. R&D and software capex rose 18% YoY to strengthen ROCm 7 enterprise adoption."
            ),
        ],
    }

    # Add concise indexed filings for remaining screener equities so every ticker in the workspace responds cleanly
    for extra_t, comp, rev, margin, capex, risk in [
        ("META", "Meta Platforms", "$48.2B (+18% YoY)", "43.2%", "$44.5B FY26 (guided $52B FY27)", "Reality Labs annual operating loss of $16.8B and EU ad-targeting compliance scrutiny"),
        ("JPM", "JPMorgan Chase", "$44.6B NII+Fees (+7% YoY)", "38.5% ROE-adj", "$16.8B technology & AI spend", "Commercial real estate office reserve builds and lower net interest income sensitivity on Fed cuts"),
        ("AVGO", "Broadcom", "$15.4B (+21% YoY)", "63.8% Adj EBITDA", "$1.1B capex", "VMware customer renewal churn risk and custom XPU concentration among top 3 hyperscalers"),
        ("ES=F", "S&P 500 Futures", "S&P 500 EPS $274 (+11.2% YoY)", "12.4% Net Margin", "Mag-7 capex $290B annualized", "Top-10 index weight concentration at 36.4% and elevated forward P/E multiple of 21.8x"),
        ("CL=F", "WTI Crude Oil Futures", "Global demand 104.1 mb/d (+1.1 mb/d)", "OPEC+ spare capacity 4.8 mb/d", "U.S. shale capex flat YoY", "Non-OPEC supply additions from Guyana/Brazil and sluggish Chinese petrochemical throughput"),
    ]:
        filings[extra_t] = [
            _p(
                extra_t, "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 5,
                f"{comp} Management / Research", "Q4 '26 Performance & Guidance", "2026-11-10",
                f"{comp} reported Q4 '26 baseline headline performance of {rev} with profitability tracking {margin}. Management tone turned more constructive in Q4 '26 versus Q3 '26 on visibility into FY27 demand."
            ),
            _p(
                extra_t, "TRANSCRIPT", "Transcript Q4 '26", "Q4 '26", 12,
                f"{comp} CFO / Macro Strategist", "Capex & Risk Flags", "2026-11-10",
                f"Capital allocation featured {capex}. Primary red flags disclosed in filings include {risk}."
            ),
            _p(
                extra_t, "TRANSCRIPT", "Transcript Q3 '26", "Q3 '26", 14,
                f"{comp} Management / Research", "Q3 '26 Baseline Comparison", "2026-08-12",
                f"In Q3 '26, management emphasized disciplined cost control and maintained cautious forward commentary pending macro rate clarity before tightening guidance upward in Q4 '26."
            ),
        ]

    return filings
