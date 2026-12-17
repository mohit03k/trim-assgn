# Metrics — draft measurement plan

Defined on 2026-12-16. Analytics aren't implemented yet. These are the metrics to collect, with no measured baseline so far.

## North Star

**Qualified comparisons completed per week:** every workload is priced and compatible, with at least $50 in potential monthly savings. The $50 threshold is a proposed sales filter. It doesn't establish model quality or predict whether someone will switch.

Track low- and zero-savings reports separately, and keep them visible. For someone with Yash's $8/month bill, a small saving may help them decide to keep their current setup.

## Three inputs

| Metric                | Definition                                      |
| --------------------- | ----------------------------------------------- |
| Comparison completion | Complete comparisons ÷ calculator starts        |
| Report save rate      | Saved reports ÷ complete comparisons            |
| Email request rate    | Provider-accepted report emails ÷ saved reports |

Provider acceptance doesn't confirm inbox delivery. The project owner confirmed one successful email test. Production conversion rates are still unmeasured.

## Events to add before acquisition

The app is deployed, but analytics are not installed. Before acquisition starts, track calculator start, comparison completion, report save, email acceptance/failure, and public report visits. Use an anonymous session identifier, workload count, and broad savings bands. Keep descriptions, token inputs, email addresses, and company names out of analytics.

Use campaign tags to connect each completed report to its acquisition source. Exclude development traffic, social-image crawlers, and duplicate email retries from conversion counts.

Track intake failures, timeouts, budget blocks, and report/email errors alongside conversion. If completion drops, check which step is failing. Keep the savings rules independent of conversion targets. Add call bookings and paying customers once there is a sales process to measure.
