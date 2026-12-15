# How the savings calculation works

The calculator estimates an **uncached list-price baseline**. This is not an imported bill: a user's existing bill may already include automatic caching or batch discounts.

## 1. Build eligible model options

Use the task tiers, quality requirement, and reviewed request-size limits in [MODEL_TIERS.md](MODEL_TIERS.md). Calculate a complete optimization plan for each eligible model, using that model's prices and prompt-length tier. Rank by the final estimated cost, not just list price.

## 2. Split traffic

For `N` monthly requests and batch-eligible percentage `b`:

```text
Delayed requests = floor(N × b / 100)
Real-time requests = N − delayed requests
```

If the selected model has no verified batch discount, all requests stay in the normal pool. The latency-eligible count remains visible. A percentage means traffic _can_ wait; it does not force use of a more expensive batch plan.

Both pools use the entered average token counts. Volume and token counts are rounded down to whole requests/tokens, never inflated.

## 3. Calculate caching for each pool

```text
Repeated tokens = floor(input tokens × repeated-prefix percentage / 100)
Eligible prefix = repeated tokens, limited by the provider's rules
Hits = min(floor(pool requests × assumed hit rate / 100),
           pool requests − cold requests)
Misses/writes = pool requests − hits

Cache-plan cost = (
    pool requests × non-cacheable input × normal input rate
  + hits × eligible prefix × cache-read rate
  + misses × eligible prefix × cache-write/miss rate
  + pool requests × output tokens × output rate
) / 1,000,000
```

The hit rate is an editable assumption, initially **80%**. Prefix share and hit rate mean different things: a repeated 2,000-token policy can still miss the cache if it changes, expires, or is routed elsewhere.

Write tokens replace the ordinary input charge for that prefix. They are not charged twice. All non-prefix input and output still carry their applicable rates. A pool starts with at least one cold miss; DeepSeek's reviewed common-prefix scenario starts with two. If the cache plan is not cheaper, it is skipped.

One reusable prefix is assumed per workload. Real-time and delayed pools are warmed independently; at high hit rates this can introduce one additional cold write compared with one combined pool. Retention, timing, concurrency, and actual cache hits are not simulated. These are conditional estimates, not measured provider usage.

## 4. Calculate batching on delayed traffic

- With verified stacking, apply the batch price factor to the delayed pool's cache plan, including writes and output.
- Without verified stacking, compare the delayed pool's cache-only cost against its uncached batch cost. Use the cheaper option.
- With unknown batch prices, apply no batch reduction.

All currently verified batch factors are 50% of standard token charges. This factor is attached to supported model entries, not assumed globally.

## 5. Attribute only savings used by the final plan

```text
Model contribution = original baseline − selected-model list cost
Caching contribution = selected-model list cost − cost after actual caching
Batch contribution = cost after actual caching − final estimated cost

Total monthly savings = all three contributions added together
Annual savings = monthly savings × 12
```

If batch-only wins for a pool, its unused cache plan receives **zero caching credit**. If the same model wins, the model contribution is zero. A model with a higher list price can still win after optimizations; the model contribution is then negative and shown as an added cost, not hidden as savings.

Example: 100 requests, 2,000 input tokens, 1,000 output tokens, a 50% repeated prefix, and an 80% cache-hit assumption on Haiku 5.5:

```text
Uncached baseline:           $0.07000
After caching with writes:  $0.06330
After 100% eligible batch:  $0.03165

Caching savings:            $0.00670
Incremental batch savings:  $0.03165
Total savings:              $0.03835
```

Adding the standalone $0.035 batch reduction to caching savings would overstate the result. The regression test checks the correct combined calculation exactly.

## Precision and limits

Amounts use integer nanodollars. Published standard/cache rates are exact at this precision; a percentage batch charge rounds upward by at most one nanodollar per pool. Cents are rounded only for display. Positive amounts below one cent are labeled `<$0.01`.

Combined totals are hidden when any line is unpriced, outside the reviewed size limits, or has an unresolved quality gap. Routing and the optional Meterline commitment are described below. Migration effort, tools, taxes, regional premiums, and retries are excluded.

See [PRICING_SOURCES.md](PRICING_SOURCES.md) for every enabled rate, source, and provider-specific limitation.

## Optional routing plan

`routingShare` defaults to 0. At 0, compare full model replacements as before. Above 0, compare retaining the current model against routing the entered share to each cheaper eligible target. This is a user-selected trade-off: the remainder must stay on the current model, so a full replacement is not ranked alongside split plans.

- Routed requests = floor(monthly requests × routingShare / 100).
- Retained requests = monthly requests − routed requests.
- Both models must meet the selected task tier and request-size limits. If any traffic stays on a current model below that tier, routing is unavailable. “Easy” is a user assumption; it never relaxes frontier or agent requirements.
- Input/output sizes, prefix share, hit-rate assumption, and batch share are the same on both legs. Each leg runs the existing pricing engine independently, including its own cache cold starts and batch-request rounding. This also applies when the retained count is zero.
- A target must have a lower list cost for the moved share. Keep-current remains an option if splitting is more expensive after discounts or no cheaper target qualifies. Zero routed requests do not create a target plan.
- Split list price = target list cost for routed requests + original model list cost for retained requests. Routing savings = original whole-workload list price − split list price. Full-model-change contribution is zero for a split plan; these two contributions are mutually exclusive.
- Cache and batch savings are the sums of the two legs. No router inference cost, evaluation overhead, fallback retries, or changed token lengths are included. Real routing requires testing prompts and measuring success; this calculator only estimates spend.

## Optional committed capacity

`committedCapacity` defaults to false. The assignment’s fictional Meterline offer is modeled as an **assumed 20% discount**, with no verified provider contract or minimum-spend terms. It does not sign up or commit the user to anything.

For stacking, the explicit product assumption is 20% off the **remaining optimized token bill** after routing/model selection, caching, and batch. It is not an additional 20% of the original list baseline. Discount = floor(remaining nanodollars / 5); final spend = remaining spend − discount. This rounds conservatively at nanodollar precision and applies the discount once to the whole plan.

Example without caching or batch: 10,000 requests, 1,000 input and 250 output tokens on Astra cost $180. Routing 30% to DeepSeek Flash costs $1.80 for 3,000 routed requests plus $126 for 7,000 retained requests, totaling $127.80. Routing saves $52.20. Optional commitment saves $25.56 and leaves $102.24. Total savings are $77.76, not a full replacement saving plus routing plus 20% of $180.

The five contributions reconcile: full-model change + routing + caching + batch + commitment = current list baseline − final estimate. An increase in selected list price remains a negative model-change contribution. Quality gaps and unpriced workloads are excluded from combined savings.
