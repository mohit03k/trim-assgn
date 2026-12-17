# Retro

Updated 2026-12-17. These answers use recorded bugs, code changes, and test results. Live results reported by the project owner are identified separately from automated checks.

## 1. Hardest bug: local intake returned 403

The local calculator could submit a description, but `/api/intake` rejected it before any model call. The response said the request had to come from the calculator, even though that was exactly where it came from. The first thing to check was the origin guard, rather than the Groq key: a 403 at that point meant the request had not reached extraction.

The existing route tests used localhost for both the browser origin and the request URL. That hid a difference in the real setup. The browser sent `http://localhost:3000`, while Next's internal URL used `http://0.0.0.0:3000`. A regression test with those two values reproduced the rejection without spending tokens.

The fix accepts development loopback aliases only when their protocol and port match. Production accepts the configured public origin; it doesn't trust arbitrary forwarded host headers. The shared guard now covers intake, report saving, and email requests, with tests for foreign origins and mismatched ports as well as the reported case.

This fixed the reproduced failure, but a successful regression test doesn't prove a full live extraction. That browser retry wasn't recorded. The useful lesson was to test the request shape the server actually sees, including its internal host, instead of giving both sides identical convenient values.

## 2. Decision reversed: hiding blocked sharing

Sharing originally disappeared when a comparison wasn't complete. That seemed reasonable because the server shouldn't save a report with missing prices or an unmet quality requirement. In practice, hiding the section removed the explanation too.

The user hit this with Luna on a Chat workload whose selected quality tier was above the model's reviewed tier. The current setup was cheaper, but it didn't meet the stated requirement. Without a visible share section, the user downloaded workload JSON and asked where the sharing option was. The interface made an input export look like the closest available action.

The change kept the share section visible, disabled saving where necessary, and explained what to review. A **Save & share** shortcut now points to it from the results toolbar. Export became **Download inputs (JSON)** so its purpose is clear. Three rendering regressions cover the quality-gap case, missing prices, and a complete comparison.

The eligibility rule stayed intact. Lowering a user's requirement just to enable sharing would make the comparison misleading. The reversed decision was about visibility: a blocked action can still help someone understand the next step. The same principle applies to low savings. A report that suggests keeping an already-lean stack can still be a useful result.

## 3. Prompt design and validation

The main prompt decision was to keep extraction separate from recommendations. The model reads a description and returns workload fields. It doesn't choose a cheaper model, calculate savings, or silently fill gaps. Prices and eligibility belong to the deterministic engine, where the rules can be checked independently.

For example, “50,000 support chats per month on Astra” supplies volume and a model alias, but no token counts or quality requirement. The prompt requires those missing values to stay null. A model alias or inferred task must be marked for review. A daily rate without an explicit period must not become an invented monthly count.

The concrete failure case in the provider tests is a simulated response with `requests: -1`. Other cases contain malformed JSON or an incomplete object. The server rejects these responses; review also blocks application when required usage or quality fields are missing. Valid JSON alone is not enough. [PROMPTS.md](PROMPTS.md) includes the exact prompt, schema, and reproducible validation cases.

On 2026-12-17, the project owner ran three descriptions through the deployed intake and reported that all passed. A daily workload with unspecified operating days left monthly requests missing. A workload with 10,000 monthly requests, 20 million monthly input tokens, and 2 million monthly output tokens produced 2,000 input and 200 output tokens per request. An explicitly undecided quality requirement stayed missing.

Those are live manual checks, separate from the injected provider failures. They support the current rules for those three inputs, not a general extraction-accuracy claim. Only one prompt version is recorded in git, and none of these checks exposed a failure requiring a revision. No before-and-after prompt fix is claimed. The exact descriptions and expected outcomes are retained in [PROMPTS.md](PROMPTS.md).

## 4. AI coding tools and a mistake caught

Codex helped implement components, API routes, calculation rules, tests, and documentation. The design and motion skills guided UI changes; the humanizer skill helped shorten prose while preserving technical terms and quoted interview material. These tools sped up drafting, but generated code still needed checks against the actual runtime and requirements.

The clearest mistake was the social preview. Its first implementation passed type checking but failed when ImageResponse tried to render a PNG. An undefined border style wasn't accepted by the renderer. Explicit style values fixed the issue, and the tests now render real 1200×630 PNGs rather than just checking that an image response was requested. Normal and large-value samples were also visually inspected.

Other checks target claims that are easy to get wrong: cache and batch discounts must not be counted twice, saved reports must retain their original prices, and an email retry must reuse its stored payload and idempotency key. A hand-worked cost example, real SQLite persistence tests, and mocked provider failures cover those paths.

The environment couldn't start the local server or Chromium, so static rendering wasn't treated as browser proof. The owner tested the app separately and later confirmed deployed reports and email work. Mobile flows, live extraction accuracy, Redis limits, and social-platform unfurls still need their own checks.

## 5. Self-rating

The build owner supplied 7.5/10. That score is used across the five requested areas here, with the strengths and gaps behind each rating.

| Area             | Rating | Reason                                                                                                             |
| ---------------- | -----: | ------------------------------------------------------------------------------------------------------------------ |
| Discipline       | 7.5/10 | Work was logged in small steps; remaining live checks need recorded outcomes.                                      |
| Code quality     | 7.5/10 | Deterministic calculations, validation, and regression coverage are in place; cloud calls are mocked in the suite. |
| Design           | 7.5/10 | The calculator has a consistent theme and clearer sharing controls; mobile and keyboard checks remain.             |
| Problem-solving  | 7.5/10 | Reported failures became targeted regressions; the first origin tests missed the real host mismatch.               |
| Product thinking | 7.5/10 | Three conversations shaped the scope and explanations; higher-spend demand is still unvalidated.                   |

The biggest product gap is evidence that a team with a meaningful bill would act on the recommendation. All three conversations were useful, but their spend is below the proposed commercial target. The launch plan treats that target as something to test.

The biggest technical gap is live validation across the full path. A deployed page and one working email flow don't establish extraction accuracy or correct production rate limiting. The next pass should capture those results and test mobile review and sharing. More features would be less useful than closing those gaps first.
