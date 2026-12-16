# Retro — working notes

Build notes to expand into the assignment's final answers.

## Cost calculation

Batch pricing applies to the remaining eligible cost after caching. Adding both discounts against the original bill overstates savings. A hand-worked Haiku example and regression test check the combined total.

A higher list-price model can win after batch pricing. Its extra list cost appears as a negative contribution in the breakdown.

## Saved reports

Reports store their results, prices, and assumptions together. Using today's prices would change an old shared report. Tests check that rendering skips the current pricing engine.

## Accuracy checks

A conversation note said the app supplied token defaults. It actually leaves unknown counts blank for review. Corrected the note.

AI helped with UI, routes, tests, and documentation. Mocked responses check validation and failure handling. Live extraction accuracy and prompt tuning still need testing. The origin and PNG bugs below are examples of code that needed correction.

## Current blocker

The agent environment blocked local server startup and Chromium. Checks used type checking, production builds, static rendering, and real SQLite persistence tests. The project owner confirmed email works in the browser with a verified sender. Full mobile, AI-intake, and production checks remain pending.

## Email retries

A timeout doesn't tell us whether the provider accepted an email. Store its payload and ID before sending, then reuse them on retry. “Queued” confirms provider acceptance only. Automated tests cover failed responses and retries with mocked sends.

## Preview rendering

The first preview passed type checks but failed PNG rendering: ImageResponse rejected an undefined border style. Explicit style values fixed it. The tests render real PNGs as well as checking metadata.

## Local intake origin check

A local intake request returned 403. A route test reproduced it with a localhost browser origin and a 0.0.0.0 server URL. The original tests used localhost for both. The shared guard accepts development loopback aliases on the same port/protocol and configured public origins. It still rejects foreign origins. The intake browser retry is unconfirmed.

## Sharing discoverability

A quality gap hid the share section. The user tried input export because sharing wasn't visible. The share section stays visible with a reason when blocked; a toolbar shortcut makes it easier to find. Export is labeled “Download inputs (JSON)”. Tests cover the reported Luna/Chat case.

## Resend test recipient

The onboarding@resend.dev test sender only allows the Resend account email. The test used a different recipient, and the generic error hid that restriction. Errors distinguish recipient restrictions, credentials, and network failures without exposing raw provider responses. Mocked tests cover the 403. Local storage showed a pending request with no receipt; debugging sent no extra email.

## End-of-day validation — 2026-12-16

The project owner confirmed email works with a sender on their verified domain. This user-reported live result is separate from automated tests, which mock Resend. Other recipients, production delivery, and the full end-to-end flow still need checking.
