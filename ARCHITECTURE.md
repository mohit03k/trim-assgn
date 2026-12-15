# Architecture

Trim uses Next.js, React, TypeScript, and Tailwind CSS. The calculator runs in the browser; a small Next.js route handles plain-English extraction. No separate Node.js service is needed. TypeScript keeps workload and recommendation contracts shared; Tailwind keeps the existing responsive design consistent.

```mermaid
flowchart TD
  Description[User description] --> Route[POST /api/intake: origin, size, schema checks]
  Route --> Guard[Atomic Redis admission: IP rate and daily budget]
  Guard --> Groq[Groq: strict JSON Schema extraction]
  Groq --> Validate[Server Zod validation]
  Validate --> Review[Editable review: inferred and missing values]
  Review -->|Explicit confirmation| Draft[Browser workload draft]
  Manual[Manual form] --> Draft
  Draft --> Baseline[Deterministic list-price cost engine]
  Draft --> Optimize[Deterministic eligibility and savings engine]
  Baseline --> Results[Monthly/annual results and contributions]
  Optimize --> Results
  Draft <--> LocalStorage[Device localStorage]
  Route -->|Failure or disabled| Manual
```

Only the description is sent to Groq, not an existing draft or conversation history. The server returns validated fields without prices or recommendations. Unknown required inputs remain null. Review labels extracted, inferred, missing, edited, and default values; explicit confirmation replaces the draft. Pricing starts only after that application. Cancelling, discarding, invalid output, missing keys, and timeouts preserve manual entry.

The default extraction model is Groq's Qwen 3.8 27B preview, with reasoning disabled. The reviewed production alternative is GPT-OSS 20B on Groq with low reasoning effort. Both support strict JSON Schema; Zod validates again rather than trusting the provider. Schema generation and runtime validation share one definition. Exact prompts and the generated schema are in [PROMPTS.md](PROMPTS.md).

Cost/latency are bounded by 4,000 input characters, five extracted lines, 4,096 completion tokens, a 20-second provider timeout, no automatic retries, and fixed reviewed model choices. Production requires a shared Redis REST store: an atomic script checks the five-per-ten-minute IP limit and reserves $0.13 from a $5 UTC-day allowance per dedicated API key before a paid call. Failed attempts keep their reservation. Redis outages or missing configuration disable AI intake before spending; manual entry continues. Development-only counters live in process memory and reset on restart. See [README.md](README.md) for deployment, proxy-header, rate, and pricing assumptions.

Redis contains budget counters and hashed identifiers, not descriptions or extracted workloads. Application code does not log descriptions, keys, or raw provider errors. Browser drafts remain local. There is currently no report database, email delivery, lead capture, or public report URL; those assignment features remain to be built.

At 10,000 reports per day, keep the deterministic engine in the browser, move persisted reports/leads into a managed database, and queue email separately. Retain shared atomic admission and add observability without logging descriptions. Cache the static model catalog. The current 38-attempt daily AI allowance intentionally cannot serve that volume: increase a measured budget or retain manual entry after the cap, and load-test both provider rate limits and Redis. Add a small labeled live extraction evaluation set before changing the model or prompt. Report sharing needs public/private data separation and OG metadata, rather than exposing local drafts.
