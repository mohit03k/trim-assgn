# Retro — working notes

Short notes from the build. These are not the final assignment answers yet.

## Cost calculation

Caching and batch savings cannot be added as separate discounts on the original bill. Batch must use the remaining eligible cost. Added a hand-worked Haiku example and regression test to check the combined total.

A model with a higher list price can still be cheaper after batch pricing. The breakdown shows the extra model cost as a negative contribution so the savings still add up.

## Saved reports

Saved the results, prices, and assumptions together. Recalculating old links with current prices would change what someone originally shared. Tests check that public reports render without calling the current pricing engine.

## Accuracy checks

A conversation note claimed the app supplied token defaults. The intake actually leaves unknown token counts blank for review, so the note was corrected to match the product.

AI helped with UI, routes, tests, and documentation. Mocked provider responses check validation and failures; they do not establish live extraction accuracy. Prompt tuning and a specific AI coding mistake still need notes from actual testing.

## Current blocker

The environment blocked local server startup and Chromium. Used type checks, production builds, static rendering, and real SQLite persistence tests. Browser interaction and live provider checks remain pending.

## Email retries

A timeout can leave us unsure whether the provider accepted an email. Store the request payload and ID before sending, then reuse both on retry. “Queued” means provider acceptance; inbox delivery is not confirmed. Tests cover a failed response and retry without claiming a live send.

## Preview rendering

The first preview passed type checks but failed the PNG test because ImageResponse rejected an undefined border style. Used explicit style values and kept tests that render real PNGs, rather than only checking metadata.
