# Automated tests

Run `npm test`. Current tests live in `src/lib/workload.test.ts`:

| Test                   | Coverage                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| Valid draft round-trip | Every entered field survives JSON persistence.                                                    |
| Malformed storage      | Bad JSON, empty lists, and wrong structures are rejected.                                         |
| Invalid fields         | Negative/fractional values, incorrect types, unknown enums, and invalid percentages are rejected. |
| Draft bounds           | Duplicate IDs and lists over the maximum are rejected.                                            |
| Zero traffic           | No monthly tokens are invented for zero requests.                                                 |
| Multiple workloads     | Monthly totals account for each line’s individual token counts.                                   |

Run the same command for `src/lib/cost-engine.test.ts`:

| Test                        | Coverage                                                                     |
| --------------------------- | ---------------------------------------------------------------------------- |
| Separate token charges      | Monthly input and output costs use their own published rates.                |
| Output-only workload        | Output pricing still applies with no input tokens.                           |
| Zero traffic                | Zero requests cost zero.                                                     |
| Baseline isolation          | Caching and batch opportunity fields do not reduce current list-price spend. |
| Small costs and aggregation | Sub-cent costs survive and totals are summed before rounding.                |
| OpenAI context threshold    | Boundary values and whole-request input/output rates are correct.            |
| Haiku context threshold     | Separate long-prompt rates apply above the threshold.                        |
| Missing prices              | Missing models, unknown models, and provider mismatches stay unpriced.       |
| Partial estimates           | Missing prices cannot produce a complete total.                              |
| Invalid numeric inputs      | Invalid values are rejected before cost arithmetic.                          |
| Older saved drafts          | Unknown IDs survive restoration without receiving an unrelated price.        |
| Catalog coverage            | Six priced providers and unique model entries.                               |
| Catalog arithmetic          | Every catalog price works with both ordinary and long prompts.               |

Run the same command for `src/lib/recommendations.test.ts`:

| Test                          | Coverage                                                                                            |
| ----------------------------- | --------------------------------------------------------------------------------------------------- |
| Lowest-cost model             | Selects an eligible alternative and calculates monthly and annual savings.                          |
| Task-specific tiers           | A focused extraction model is not automatically eligible for balanced chat.                         |
| Frontier requirement          | Lower-tier models cannot bypass a frontier quality requirement.                                     |
| Economy requirement           | Economy models can be chosen when the task and preference allow them.                               |
| Agent floor and unrated tasks | Multi-step agents keep a balanced minimum; unrated tasks are excluded.                              |
| Already-efficient model       | Retains an economical current model with zero claimed savings.                                      |
| Equal-cost options            | Ties favor the current model.                                                                       |
| Quality gap                   | Underqualified cheap models are flagged rather than called efficient.                               |
| Context filtering             | Alternatives must fit the input and output together.                                                |
| Candidate pricing thresholds  | Each alternative uses its own long-prompt prices before ranking.                                    |
| Separate input ceiling        | Current-model input limits are checked independently of total context.                              |
| Output review ceiling         | Recommendations stop outside the reviewed output envelope.                                          |
| Unpriced and invalid inputs   | Unknown models, unsupported prices, and invalid workloads receive no fabricated comparison.         |
| Zero traffic                  | Zero requests cause no savings or unnecessary model switch.                                         |
| Incomplete report             | Unpriced lines and quality gaps prevent a combined savings estimate.                                |
| Baseline preservation         | The uncached baseline stays unchanged while supported optimizations affect the final estimate.      |
| Pure calculation              | Workloads are unchanged and repeated calculations produce the same results.                         |
| Cross-policy invariants       | Every catalog model, task, and quality combination maintains eligibility and accounting identities. |
| Tier coverage                 | Every priced model has a source and a valid placement for each task.                                |

`src/components/recommendation-results.test.tsx` renders the results without a browser:

| Test                     | Coverage                                                           |
| ------------------------ | ------------------------------------------------------------------ |
| Complete comparison      | Shows annual/monthly savings, trade-offs, and source links.        |
| Incomplete comparison    | Hides combined metrics when a workload has no price.               |
| Quality-gap presentation | Does not describe an underqualified setup as economical.           |
| Optimization assumptions | Displays the caching/batch breakdown and cache-hit assumptions.    |
| Increased list cost      | Shows extra model list-price spend as an added cost, not a saving. |

`src/lib/optimization-engine.test.ts` adds 22 tests:

| Test                          | Coverage                                                                       |
| ----------------------------- | ------------------------------------------------------------------------------ |
| Cache components              | Charges variable input, reads, writes, and output once each.                   |
| No double-counting            | Verifies the exact combined caching/batch total against a hand-worked example. |
| Batch share                   | Discounts only the requests that can wait.                                     |
| Traffic pools                 | Real-time and delayed requests are disjoint and reconcile to total volume.     |
| Low reuse                     | Skips caching when writes make it more expensive.                              |
| Cold start                    | A requested 100% hit rate still includes initial misses.                       |
| Prefix thresholds             | Checks minimum eligible prefix lengths at the boundary.                        |
| Cache blocks                  | Rounds Mistral prefixes down to whole 64-token blocks.                         |
| Long-context rates            | Uses the correct OpenAI and Haiku read/write rates above pricing thresholds.   |
| Google tail                   | Keeps the trailing recomputed window uncached.                                 |
| Google stacking               | Applies verified cached rates on the batch tier.                               |
| Exclusive cache plan          | Uses cache-only when it is cheaper than non-stacking batch.                    |
| Exclusive batch plan          | Gives no caching credit when the final delayed plan uses batch alone.          |
| Unknown prices                | Does not invent unpublished cache or batch discounts.                          |
| DeepSeek prefix units         | Leaves two initial misses for a new common prefix.                             |
| Legacy drafts                 | Restores older drafts with the 80% assumption; rejects invalid hit rates.      |
| Whole requests / zero traffic | Floors partial batch requests and handles empty traffic.                       |
| Catalog extremes              | Every model stays bounded and reconciled at 0%/100% settings.                  |
| Ranking                       | Selects by optimized cost even when list-price rankings differ.                |
| Signed contribution           | Shows a higher list price as a negative model contribution.                    |
| Same-model savings            | Keeps the current model while finding a batch reduction.                       |
| Aggregate accounting          | The report chart, monthly difference, and annual total reconcile.              |

There are **158 tests** in total. Routing tests cover request splitting, retained-model eligibility, frontier constraints, independent cache/batch legs, zero traffic, rounding, unavailable cheaper targets, legacy drafts, and contribution totals. Commitment tests check 20% of remaining spend and monthly/annual reconciliation. Results rendering checks both routing legs and the illustrative discount label. The required AI-output validation coverage is now implemented, including invalid counts/types, missing/extra fields, and inference markers. Static-render tests do not replace checking the page in a browser.

AI intake tests run with the same `npm test` command and do not need provider credentials:

| File                                     | Tests | Coverage                                                                                                                                                                                                                  |
| ---------------------------------------- | ----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/intake.test.ts`                 |     8 | Multiple lines and inference markers; numeric/enum/shape bounds; invalid inference metadata; line/note bounds; blocking unknown values; safe reviewed conversion/defaults/IDs; generated JSON Schema; request validation. |
| `src/lib/server/intake-provider.test.ts` |     6 | Strict payload and model allowlist; successful extraction; malformed/schema-invalid output; truncation/refusals; provider errors/timeouts; streamed body limits.                                                          |
| `src/lib/server/intake-guard.test.ts`    |     4 | Per-IP windows; conservative daily reservations across IPs and UTC reset; production fail-closed setup; atomic Redis request and hashed identifiers.                                                                      |
| `src/app/api/intake/route.test.ts`       |     7 | Successful extraction with no costs or key exposure; disabled/missing key fallback; input/body/origin limits; rate/budget 429s; store failures; safe timeout/invalid-output messages; trusted-header handling.            |

Groq and Redis calls are mocked. These tests verify the contract and admission behavior, not live extraction accuracy, provider schema support, or actual Redis execution. No real descriptions or API keys are used in CI. Browser review/edit/apply, cancellation, keyboard focus, responsive layout, and a real Groq extraction must still be checked outside this restricted environment.

Saved-report tests also run with `npm test`:

| File                                  | Tests | Coverage                                                                                                                                                                                                                                                  |
| ------------------------------------- | ----: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/saved-report.test.ts`        |     7 | Server-computed totals and name/ID redaction; exact BigInt/routing round-trip; signed contributions; frozen pricing/source context; incomplete/zero-savings cases; rejected totals/contact fields and malformed inputs; corrupted snapshots and versions. |
| `src/lib/server/report-store.test.ts` |     8 | Real SQLite persistence across connections and duplicate protection; unknown/invalid IDs; concurrent rate admission and window reset; production/partial-config failure; parameterized Turso requests/connection closing; remote errors.                  |
| `src/app/api/reports/route.test.ts`   |     6 | Safe creation/public path; rejected totals/contact fields, oversized bodies, and origins; incomplete comparisons; rate limits; private retryable database failures; trusted-header handling.                                                              |
| `src/app/report/[id]/page.test.tsx`   |     4 | Rendering frozen totals with live calculation/policy lookups disabled; saved policy rates on routing legs; private-name-free share metadata; missing reports return 404.                                                                                  |

SQLite tests create and remove their own temporary files. They verify actual persistence without API keys or network access. Turso HTTP calls are mocked, so a live cloud connection still needs verification. Browser save/copy/open behavior and responsive layout remain manual checks because this environment blocks Chromium/local server startup. PNG generation is covered by the preview tests below.

Report email tests run with the same command. The report-store suite now has eight tests, including the two email cases below:

| File                                           | Added tests | Coverage                                                                                                                                                                                                                                                |
| ---------------------------------------------- | ----------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/server/report-email.test.ts`          |           5 | Contact validation/normalization; sender and canonical URL checks; frozen report content without private names; Resend idempotency/auth headers; rejection, timeout, and malformed-response handling.                                                   |
| `src/lib/server/report-store.test.ts`          |           2 | Private contacts and delivery state survive reopening; duplicate attempts keep the original payload/ID; public snapshots remain private-data-free; IP/recipient limits and resets.                                                                      |
| `src/app/api/reports/[id]/email/route.test.ts` |           9 | Contact capture/provider acceptance; accepted-request deduplication; malformed/oversized/cross-origin requests; honeypot; missing setup; missing reports and limits; safe provider failure/retry; stale pending requests; failure recording acceptance. |

Resend calls are mocked. No test sends email to a real address. The suite does not verify live domain setup, inbox delivery, or browser form/retry/focus behavior; the latest user-reported manual result is recorded below. A successful API test proves provider acceptance handling, not delivery to an inbox.

`src/app/report/[id]/preview/route.test.tsx` adds four tests: real 1200×630 PNG generation without recomputation, private-data-free summary values including zero/sub-cent savings, large-value rendering, and missing-report/store-error responses. The existing report metadata test now checks absolute preview URLs, dimensions, alt text, and the X large-image card. These tests use the real ImageResponse renderer with mocked database reads, not a mocked image generator.

Normal, zero-savings, and large-value PNG samples were rendered locally; normal and large-value samples were visually inspected. `APP_URL` is now configured for production. Live WhatsApp/LinkedIn/X link unfurls and deployed image access remain to be checked.

`src/lib/server/request-origin.test.ts` adds nine checks for same-origin requests, development loopback/wildcard aliases, port and protocol mismatches, production restrictions, configured public origins behind proxies, untrusted forwarding headers, cross-site requests, malformed origins, and clients without an Origin header. The intake route adds a regression test for `Origin: http://localhost:3000` with Next's internal `http://0.0.0.0:3000` URL. These ten tests reproduce the local 403 without making a Groq call.

`src/components/save-report.test.tsx` adds three rendering regressions: the reported Luna/Chat quality gap keeps the share control visible with a disabled button and explanation; unknown prices show a blocked state; a complete comparison enables saving. The results toolbar now links to this section, and input export is labeled as a JSON download.

Two email regression tests classify Resend's test-recipient, sender-domain, credential, quota, idempotency, timeout, and network errors and check that the route returns actionable messages without exposing provider response text, recipient addresses, or keys. The provider and email-route suites now contain six and ten tests respectively.

## Manual validation notes — 2026-12-16

The project owner reported that report email works after using a sender on a verified domain. This supplements the mocked Resend tests; the agent did not send a live email. Full AI extraction accuracy, mobile/keyboard flows, production Turso/Redis access, and live social-link previews remain unconfirmed. These are remaining checks, not recorded failures.

## Deployment check — 2026-12-17

Deployed at [trim-assgn.vercel.app](https://trim-assgn.vercel.app/). The project owner initially saw a saved-report error and an email configuration error. After checking production variables and redeploying, they reported both working. This is a user-reported manual result, not an automated end-to-end test. The agent could not independently reach the deployment from its environment.

Still to check separately: production Redis limits, mobile/keyboard flows, social-platform previews, and broader extraction accuracy. A working report/email flow does not verify those paths.

## Live intake checks — 2026-12-17

The project owner reported all three deployed intake checks passed: unspecified operating days kept monthly requests missing; 20M input / 2M output tokens across 10,000 monthly requests became 2,000 / 200 tokens per request; an undecided quality requirement stayed missing. Exact inputs are in [PROMPTS.md](PROMPTS.md). These are user-reported manual results without captured raw responses, not new automated tests or a measured accuracy rate. No failure or prompt revision occurred in these checks.
