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

Combined totals are hidden when any line is unpriced, outside the reviewed size limits, or has an unresolved quality gap. Routing, Meterline's committed discount, migration effort, tools, taxes, regional premiums, and retries remain outside this increment.

See [PRICING_SOURCES.md](PRICING_SOURCES.md) for every enabled rate, source, and provider-specific limitation.
