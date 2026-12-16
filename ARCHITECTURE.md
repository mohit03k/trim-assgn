# Architecture

## Stack

- **Next.js + React:** UI, API routes, and public report pages in one app.
- **TypeScript + Zod:** shared types and validation for inputs and AI responses.
- **Tailwind CSS:** responsive styling near the components.
- **SQLite / Turso:** local report storage and persistent production storage.

Next.js handles the server work, so a separate backend is not needed.

## Data flow

```mermaid
flowchart TD
  Description[Workload description] --> API[Next.js API: validate and check limits]
  API --> Groq[Groq: extract fields]
  Groq --> Review[Validate, review, and edit]
  Review --> Draft[Confirmed workload]
  Manual[Manual form] --> Draft
  Draft <--> LocalStorage[Device draft]
  Draft --> Engine[Cost and recommendation engine]
  Engine --> Results[Costs, options, and savings]
  Results -->|Save| Server[Validate and recalculate on server]
  Server --> DB[SQLite / Turso]
  DB --> Report[Public report link]
  DB --> Preview[PNG preview from saved costs]
  Report -->|Optional email request| Contact[Private contact and delivery record]
  Contact --> Resend[Resend: email the report link]
```

AI extracts fields only. Missing values stay blank, and inferred values are marked for review. Users confirm the fields before calculation. Pricing, model eligibility, and savings use deterministic code. Manual entry works when AI is disabled or fails.

## Saved reports

- Drafts stay on the device until the user saves a report.
- Saving captures usage, results, prices, assumptions, sources, and calculation version.
- Public pages use that snapshot, so later price updates do not change old reports.
- Public snapshots exclude workload names and original draft IDs. Optional email/company details use a separate private table.
- Random report IDs give each report a public link. Anyone with the link can view it.
- Production requires Turso; database failures leave local drafts and results usable.

## Cost and request limits

- Intake: 4,000 characters, five workloads, 4,096 output tokens, and a 20-second timeout. No automatic retries.
- Production Redis checks request limits and reserves $0.13 per attempt against a $5 UTC-day budget, allowing up to 38 attempts.
  Failed calls keep their reservation.
- Intake and report saving each allow five attempts per trusted IP per ten minutes. Without a trusted proxy header, callers share one bucket.
- Missing or unavailable production Redis disables AI intake. Local development counters reset on restart.

Full setup and budget assumptions are in [README.md](README.md). The prompt and output schema are in [PROMPTS.md](PROMPTS.md).

## At 10,000 reports a day

Keep calculations in the browser, load-test Turso and Redis, and queue email separately. Measure AI usage before increasing its budget;
the current allowance cannot support that volume. Keep future contact records separate from public reports and monitor failures without
logging descriptions or keys.

## Report email

A form appears after report saving. The server validates the email/company, checks IP and recipient limits, and stores a private contact/delivery record. Resend receives the recipient and report content; company names stay in our database.

Retries reuse the original payload and request ID. Accepted requests are not sent again; unconfirmed requests stop retrying after 23 hours. Missing configuration and provider errors preserve the public link. “Queued” confirms provider acceptance; delivery webhooks are not implemented.

## Social previews

`/report/[id]/preview` generates a 1200×630 PNG from saved costs and savings using Next.js ImageResponse. Open Graph and X metadata point to it using the configured `APP_URL`. The image excludes contact details and workload names, uses bundled fonts, and makes no AI calls. Missing reports return 404; database failures return a retryable error.
