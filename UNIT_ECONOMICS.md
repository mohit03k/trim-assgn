# Unit economics — working assumptions

Started on 2026-12-16. Contract, margin, and conversion numbers are assumptions, not a Meterline quote. No measured sales or acquisition costs yet.

## Tool costs we can explain now

Manual comparisons, report saving, and preview generation make no LLM calls. Hosting, database, and email costs still need measuring.

The Groq snapshot prices Qwen at $0.80 per million input tokens and $4.00 per million output tokens. Example: 4,000 input and 1,000 output tokens.

```text
Intake cost = 4,000 × $0.80 / 1M + 1,000 × $4.00 / 1M
            = $0.0072
100 such requests = $0.72
```

Those token counts are illustrative. Reserving $0.13 per attempt against a $5 UTC-day allowance caps admissions at 38 attempts. The reservation limits spending; actual billed cost varies. Rates and bounds: [PRICING_SOURCES.md](PRICING_SOURCES.md).

## Initial conversion model

| Input                                       | Unvalidated assumption |
| ------------------------------------------- | ---------------------: |
| Customer contract                           |           $2,000/month |
| Meterline gross margin after capacity costs |                    10% |
| Qualified report → booked call              |                    10% |
| Booked call → paying customer               |                    10% |

```text
Annual contract value = $2,000 × 12 = $24,000
First-year gross profit = $24,000 × 10% = $2,400
Report → customer conversion = 10% × 10% = 1%
Expected first-year gross profit per qualified report = $24
```

The expected $24 per qualified report must cover acquisition, tooling, and servicing. Include unpaid outreach time in CAC:

```text
CAC = (cash spend + acquisition hours × assigned hourly cost) / new customers
```

Under these assumptions, 42 customers produce $1.008M ARR and require roughly 4,200 qualified reports. The 18-month target still needs a credible acquisition plan; this calculation isn't a forecast.

Still needed: channel costs and time spent, token usage including retries, hosting/email bills, evidence for contract size and margin, and churn/servicing assumptions. There are no paid customers or measured conversion rates to report.
