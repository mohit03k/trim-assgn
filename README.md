# Trim

Trim helps developers and founders map their LLM workloads and estimate monthly API spending. The current build includes manual entry, saved drafts, a sourced model catalog, and a per-workload cost breakdown for the fictional Meterline assignment.

## Run locally

Requires Node.js 22 and npm.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. The manual calculator works without any keys.

To enable plain-English intake locally, copy `.env.example` to `.env.local`, add your `GROQ_API_KEY`, then restart `npm run dev`. Keep the key server-side; do not use a `NEXT_PUBLIC_` variable. The default model is `qwen/qwen3.8-27b` on Groq. It is a preview model; `GROQ_MODEL=openai/gpt-oss-20b` is the reviewed production alternative. `AI_INTAKE_ENABLED=false` turns intake off while keeping the manual calculator usable.

Describe a workload, click **Extract workload details**, and review the fields and inferred-value labels. Supply missing usage and quality details. **Replace draft with reviewed workloads** explicitly applies the reviewed lines; only then does the calculator use them. Discarding or failing extraction leaves the existing draft intact. AI input supports up to five workloads per call; manual entry supports twenty.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

Drafts are stored in localStorage on the current device. AI intake sends only the entered description to our Next.js API route and Groq. The application does not persist or log that description; normal hosting/provider processing still applies. Manual entry sends no workload to the server. Model prices are a checked-in snapshot covering six providers; sources, exceptions, and assumptions are listed in [PRICING_SOURCES.md](PRICING_SOURCES.md).

The calculator estimates an uncached list-price baseline, then compares eligible models with supported caching and batch rates. Repeated-prefix share, an editable cache-hit assumption, and batch-eligible traffic determine the estimate. Results show up to three options, monthly/annual savings, and each lever's contribution. See [MODEL_TIERS.md](MODEL_TIERS.md) for eligibility and [OPTIMIZATION_LOGIC.md](OPTIMIZATION_LOGIC.md) for the math and assumptions. Optional routing moves the entered share to a cheaper eligible model while retaining the rest on the current model. An optional, illustrative Meterline commitment takes 20% off the remaining optimized bill. Both controls default off. Old model IDs stay intact and remain unpriced until a verified catalog model is selected.

## Decisions

The interface uses oat surfaces, warm amber actions, heavy headings, and rounded cards. See [DESIGN.md](DESIGN.md). Selected transitions-dev snippets handle headline reveals, result panels, and accordions. Reduced-motion preferences are respected, and keyboard-triggered panel changes are immediate. Geist is self-hosted; its license is in `public/fonts/LICENSE.txt`.

1. **Next.js + TypeScript:** one codebase for the current interface and later server endpoints, report pages, and social images.
2. **Tailwind CSS:** requested by the project owner; keeps responsive styling near its components.
3. **Manual entry first:** delivers a usable foundation before adding an external AI dependency.
4. **Sourced catalog with explicit gaps:** provider-specific dropdowns use verified prices; unknown models stay unpriced. Integer arithmetic preserves small costs before display rounding.
5. **Local drafts before server storage:** no account or infrastructure is needed to enter workloads; public reports will require backend persistence later.

## Intake limits and deployment

The `/api/intake` route validates both requests and structured model output with Zod. It accepts at most 4,000 description characters / 24 KB of JSON, limits output to 4,096 tokens / 64 KB of response data, and times out the Groq call after 20 seconds. Errors return a clear manual-entry message without exposing provider responses or credentials. See [PROMPTS.md](PROMPTS.md) for the full prompt/schema and [ARCHITECTURE.md](ARCHITECTURE.md) for the data flow.

Local development uses an in-process limit of five attempts per ten minutes and a $5 UTC-day reservation budget per key. This development counter resets with the process and is not a production spend control.

Production AI intake requires `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. With a missing or failing shared store it returns 503 before making a paid request; manual entry still works. An atomic Redis script reserves $0.13 per admitted call before contacting Groq, including failures, timeouts, and invalid output. It does not refund reservations. The $5 budget therefore allows at most 38 attempts per UTC day across all IPs and server instances using the same key/database. This over-reserves the maximum published model-context input and configured completion cap at the highest reviewed rates. It bounds this endpoint's spend under that pricing snapshot; do not reuse its dedicated key in other applications. Prices/model allowances must be reviewed before changing models.

Use the same non-evicting Redis database for every deployment sharing the key. Daily counters expire after two days; hashed rate-limit identifiers expire after ten minutes. Do not clear the counters during a budget period. Configure `INTAKE_TRUSTED_IP_HEADER` only to a single-IP header overwritten by your hosting proxy; never trust client-supplied forwarding headers. With no trusted header, all callers share the stricter single bucket. The cap returns 429 until the next UTC day; the rate limit returns 429 with a retry hint. [Upstash REST commands](https://upstash.com/docs/redis/features/restapi) execute the admission script in one atomic operation. Groq's [organization spend limits](https://console.groq.com/docs/spend-limits) are monthly and have delayed reporting, so they are not used as the daily endpoint cap.

A real provider call and browser interaction check remain pending: tests use mocked Groq/Redis responses, and this environment blocks opening a local server and launching Chromium.
