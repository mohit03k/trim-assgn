# Trim

Trim compares LLM workloads and estimates monthly savings. Built for the fictional Meterline assignment, it supports manual or plain-English input, saved drafts, and public reports.

**Live app:** [trim-assgn.vercel.app](https://trim-assgn.vercel.app/)

## Demo

**Demo recording:** https://drive.google.com/file/d/1fkZhoxasD9Ha5OmLM_w4uWGUQx_DLbcq/view?usp=sharing

### Home page

![Trim home page with the calculator introduction](assets/hero.png)

### Savings breakdown

![Monthly costs, potential annual savings, and optimization breakdown](assets/cost.png)

### Model comparison

![Shortlisted models with estimated costs, task tiers, and trade-offs](assets/input.png)

## Run locally

Requires Node.js 22.16 or later and npm. CI uses Node.js 22.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Manual entry and local report saving work without API keys.

For AI intake, copy `.env.example` to `.env.local`, add `GROQ_API_KEY`, and restart. Keep credentials server-side, without `NEXT_PUBLIC_` prefixes.

Default: Groq's `qwen/qwen3.8-27b` preview. Production alternative: `GROQ_MODEL=openai/gpt-oss-20b`. Disable intake with `AI_INTAKE_ENABLED=false`.

## Using the calculator

1. Enter workloads manually, or describe them and click **Extract workload details**.
2. Review inferred fields and fill in missing details. Applying replaces the draft; failures leave it unchanged.
3. Compare up to three options per workload, with monthly/annual savings and a breakdown.
4. Use **Save & share** in the results toolbar, then **Save & get a public link**. Incomplete comparisons show what needs reviewing. You can then request a copy by email.

Manual entry supports 20 workloads; AI extraction supports five per call. Drafts persist on the current device.

Compare uncached list prices against model changes, supported caching/batch rates, optional routing, and an assumed Meterline 20% discount on the remaining bill. Routing and commitment default off; unknown models stay unpriced.

See [PRICING_SOURCES.md](PRICING_SOURCES.md) for prices, [MODEL_TIERS.md](MODEL_TIERS.md) for eligibility, and [OPTIMIZATION_LOGIC.md](OPTIMIZATION_LOGIC.md) for the math.

## Production setup

Set these server variables; `.env.example` lists all options. Public report metadata also requires `APP_URL` in production.

| Feature                       | Required variables                                   |
| ----------------------------- | ---------------------------------------------------- |
| AI extraction                 | `GROQ_API_KEY`                                       |
| Shared production AI limits   | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` |
| Persistent production reports | `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`             |

Report emails also require `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and `APP_URL`. Use a sending-only key, a plain sender address on a [verified Resend domain](https://resend.com/docs/dashboard/domains/introduction), and your deployed HTTPS origin. Local testing can use `http://localhost:3000`; those links work only where the dev server is reachable.

Configure `INTAKE_TRUSTED_IP_HEADER` only to a single-IP header your hosting proxy overwrites. Without it, callers share one conservative rate-limit bucket. Both intake and saving allow five attempts per trusted IP per ten minutes.

### AI limits

Zod validates requests and AI responses. Limits: 4,000 characters / 24 KB input, 4,096 tokens / 64 KB response, and a 20-second timeout. Errors preserve manual entry.

Production Redis reserves $0.13 per attempt against a $5 UTC-day budget: at most 38 attempts, including failures. Use a dedicated Groq key and the same non-evicting Redis database across deployments. Do not clear counters during the budget period. Recheck the pricing bound before changing models; see [PRICING_SOURCES.md](PRICING_SOURCES.md).

Unavailable production Redis blocks paid calls with 503; request/budget limits return 429. Local counters reset on restart and are development-only. Groq's [monthly limits](https://console.groq.com/docs/spend-limits) do not replace this daily guard.

### Saved reports

Local reports use gitignored `.data/reports.sqlite` and survive restarts. Override the path with `REPORT_DATABASE_PATH`.

Production requires Turso via [SQL over HTTP](https://docs.turso.tech/sdk/http/reference). HTTPS, `libsql://`, and `turso://` URLs work; tables are created automatically. Storage failures return 503 while the calculator remains usable.

`POST /api/reports` accepts 20 workloads / 64 KB, requires complete comparisons, and recalculates costs server-side. Snapshots preserve usage, results, prices, assumptions, sources, and calculation version. Old links keep their figures. Saving makes no LLM calls.

Reports get random 128-bit `/report/<id>` links with no automatic expiry or edit/list endpoint. Delete the record to remove access. Local links need a reachable dev server; deploy for internet sharing.

### Report email

After saving a report, enter an email and optional company name, then click **Email me this report**. The server stores contact details privately before calling [Resend](https://resend.com/docs/api-reference/emails/send-email). Missing configuration or provider errors leave the report link usable. Messages distinguish test-recipient restrictions, sender verification, credentials, limits, and connectivity; raw provider responses stay private.

Email requests are limited to five per trusted IP per ten minutes and three per recipient per UTC day, across reports. A honeypot and 4 KB body limit also apply. Failed attempts count toward the limits. Provider calls time out after ten seconds.

Retries reuse a stored payload and [Resend idempotency key](https://resend.com/docs/dashboard/emails/idempotency-keys). Accepted requests are not resent. Pending requests can be retried for 23 hours; after that, use the saved link or create a new report. **Queued** means Resend accepted the request, not confirmed inbox delivery. Delivery/bounce webhooks are not implemented. No live email is sent by the tests.

## Data and privacy

AI descriptions go to our API and Groq; application code does not store or log them. Hosting/provider processing still applies. Drafts stay local until explicit saving.

Public reports exclude names and draft IDs and request no search indexing. Anyone with the link can see models, usage, and savings. Email requests store the address, optional company, timestamp, and delivery state in a separate private `report_leads` table. These fields never enter public snapshots. The form does not opt users into marketing.

## Decisions

1. **Next.js + TypeScript:** UI, API routes, and report pages share one codebase and types.
2. **Tailwind CSS:** keeps responsive styling near its components.
3. **Manual entry first:** the calculator stays usable without AI or provider credentials.
4. **Sourced prices with explicit gaps:** unknown models stay unpriced; integer arithmetic preserves small costs before rounding.
5. **Local drafts, explicit saving:** entering workloads needs no account; sharing creates a separate public snapshot.

Design details and transitions-dev motion are in [DESIGN.md](DESIGN.md). Reduced-motion and keyboard handling are supported. Geist is self-hosted; its license is in `public/fonts/LICENSE.txt`.

## Checks and remaining work

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

158 tests include real SQLite persistence and PNG rendering. Groq, Redis, Turso, and Resend calls are mocked in the suite. On 2026-12-17, the project owner confirmed deployed report loading and email work after correcting production configuration. The owner also reported three live intake checks passed: missing monthly volume, monthly-to-per-request token conversion, and missing quality. Mobile/keyboard flows, broader extraction accuracy, Redis limits, and social-link unfurls still need separate checks.

Shared reports include a generated 1200×630 PNG with saved monthly savings and current/optimized costs. Open Graph and X large-image metadata use this preview. Set `APP_URL` to your deployed HTTPS origin; local development defaults to `http://localhost:3000`. No LLM or external image/font service is used. Preview images are cached for one hour; social platforms may keep their own cached copies. Live link unfurls still need checking after deployment.

See [TESTS.md](TESTS.md), [ARCHITECTURE.md](ARCHITECTURE.md), and [PROMPTS.md](PROMPTS.md) for details.

Submission notes: [customer conversations](CUSTOMER_CONVERSATIONS.md), [launch plan](GTM.md), [unit economics](UNIT_ECONOMICS.md), [landing copy](LANDING_COPY.md), [metrics](METRICS.md), [build log](BUILD_LOG.md), and [retro](RETRO.md).
