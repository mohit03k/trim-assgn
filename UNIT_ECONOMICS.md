# Unit economics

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

## Channel CAC and break-even

Use the planned volumes and hours in [GTM.md](GTM.md), with an assumed $30/hour cost for acquisition work. Paid media spend is $0; staff time still costs money. Model one $0.13 intake reservation per qualified report as a conservative allowance for that call. This isn't a measured all-in operating cost: unsuccessful visitors, extra attempts, hosting, database, email, and servicing must be added from actual usage.

| Channel                       | Qualified reports | Hours | Labor cost | Labor per report | Expected customers at 1% | Labor + intake CAC |
| ----------------------------- | ----------------: | ----: | ---------: | ---------------: | -----------------------: | -----------------: |
| Hacker News                   |                12 |     6 |       $180 |           $15.00 |                     0.12 |             $1,513 |
| Latent Space community        |                12 |     5 |       $150 |           $12.50 |                     0.12 |             $1,263 |
| Indie Hackers                 |                 6 |     4 |       $120 |           $20.00 |                     0.06 |             $2,013 |
| Meterline quote/renewal pilot |                20 |     4 |       $120 |            $6.00 |                     0.20 |               $613 |

Fractional customers are expected values for planning. A small test may convert nobody. The Meterline pilot is separate and conditional on sales access; its reported CAC would also need incremental sales/closing time, not just report preparation.

```text
Channel CAC = (labor per report + $0.13) / 1%
Public-channel blended CAC = ($450 + 30 × $0.13) / 0.30
                           = $1,513
First-year gross contribution after this CAC = $2,400 − $1,513
                                             = $887
Simple payback = $1,513 / ($2,000 × 10%) = 7.565 months
```

That $887 must still cover omitted operating and servicing costs. It isn't net profit. These assumptions leave little room for poor conversion: at 0.5% report-to-customer conversion, the public-channel CAC doubles to $3,026 and exceeds first-year gross profit.

For the blended public plan, break-even report-to-customer conversion before omitted costs is `$15.13 / $2,400 = 0.6304%`. With report-to-call fixed at 10%, call-to-customer must reach at least 6.304%; with call-to-customer fixed at 10%, report-to-call must reach the same 6.304%. Per-channel report-to-customer break-even is 0.6304% for Hacker News, 0.5263% for Latent Space, 0.8388% for Indie Hackers, and 0.2554% for the Meterline pilot. Additional costs raise each threshold.

## A route to $1M ARR within 18 months

At $2,000/month, 42 active customers produce `$2,000 × 12 × 42 = $1,008,000 ARR`. With no churn, 1% conversion would require 4,200 qualified reports. Allowing six customer losses before month 18 requires 48 gross wins and 4,800 qualified reports instead. The six losses are a scenario allowance, not a measured churn rate. Assume new customers start paying within the period; sales-cycle delays would move revenue later.

| Period       |                                   Qualified reports | Expected gross wins at 1% |
| ------------ | --------------------------------------------------: | ------------------------: |
| Months 1–3   | 150 total, ramping from the 30-report launch target |                       1.5 |
| Months 4–6   |                                 150/month × 3 = 450 |                       4.5 |
| Months 7–12  |                               300/month × 6 = 1,800 |                        18 |
| Months 13–18 |                               400/month × 6 = 2,400 |                        24 |
| Total        |                                               4,800 |                        48 |

At an unchanged $15.13 per qualified report, modeled acquisition plus the single-call allowance costs $72,624 across this period. It excludes the extra sales and operating costs above. Annualized gross profit at 42 active customers is $100,800; that run rate is not 18 months of realized cash profit.

The first 100-user test doesn't prove this scale. Repeated technical content, referrals, and the conditional Meterline channel would need to supply the later volume without worsening CAC. No channel has demonstrated that yet. Measure actual acquisition hours, full intake usage including retries, bills, contract size, gross margin, retention, and closing time before using this scenario as a budget.
