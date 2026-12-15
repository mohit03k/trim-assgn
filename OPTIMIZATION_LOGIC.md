# How savings are calculated

The starting point is an **uncached list-price estimate**. An existing provider bill may already include discounts, so it can differ from this baseline.

```text
Monthly baseline = requests × (input tokens × input rate
                            + output tokens × output rate) / 1,000,000
```

Rates are USD per million tokens. Each model uses its own prices and long-prompt thresholds. Sources and provider-specific rules are in [PRICING_SOURCES.md](PRICING_SOURCES.md).

## 1. Choose eligible models

Filter by task, quality tier, and reviewed input/output limits from [MODEL_TIERS.md](MODEL_TIERS.md). Rank eligible plans by their final optimized cost. Keep the current model when it ties for lowest cost.

## 2. Apply optional routing

`routingShare` defaults to 0, which compares full model replacements. Above 0, compare split plans against keeping the current model:

```text
Routed requests = floor(monthly requests × routingShare / 100)
Retained requests = monthly requests − routed requests
Split list cost = routed requests at target prices
                + retained requests at current-model prices
```

Both models must meet the selected quality and request-size requirements. The target must have a lower list cost for the moved share. The assumed “easy” share never relaxes frontier or agent requirements. Keep-current remains an option if routing costs more or no cheaper target qualifies.

Both legs use the entered token sizes and savings assumptions, but calculate caching and batch independently. A split plan receives routing credit instead of full-model replacement credit.

## 3. Split traffic for batching

For each model leg:

```text
Delayed requests = floor(requests × batchShare / 100)
Real-time requests = requests − delayed requests
```

Without a verified batch discount, all traffic stays in the normal pool. Usage inputs must be whole numbers; percentage-based request counts round down.

## 4. Calculate caching and batch costs

For each real-time or delayed pool:

```text
Repeated tokens = floor(input tokens × repeated-prefix share / 100)
Eligible prefix = repeated tokens adjusted for provider rules
Hits = min(floor(pool requests × hit rate / 100),
           max(0, pool requests − cold requests))
Writes/misses = pool requests − hits

Cache cost = (
    pool requests × non-cacheable input × normal input rate
  + hits × eligible prefix × cache-read rate
  + writes/misses × eligible prefix × cache-write rate
  + pool requests × output tokens × output rate
) / 1,000,000
```

The editable hit-rate assumption defaults to **80%**. Repeated input is not automatically a cache hit. Cache writes replace the normal prefix charge. Skip caching if it costs more.

Each pool starts cold: normally one miss, or two for the reviewed DeepSeek scenario. The estimate assumes one shared prefix per workload and separate cache warm-up for each model/traffic pool. Timing, retention, and actual hits are not simulated.

For delayed traffic:

- **Verified stacking:** apply batch pricing to the cache plan, including writes and output.
- **Unverified stacking:** choose the cheaper of cache-only and uncached batch pricing.
- **Unknown batch rates:** apply no batch discount.

Current verified batch discounts are 50%, attached only to supported entries. If batch-only wins, that pool receives no caching credit.

## 5. Apply optional commitment

`committedCapacity` defaults to false. When enabled, assume Meterline offers **20% off the remaining optimized bill**:

```text
Commitment savings = floor(remaining nanodollars / 5)
Final cost = remaining cost − commitment savings
```

This is an illustrative assignment assumption, without verified contract or minimum-spend terms. Apply it once after model selection/routing, caching, and batch.

## 6. Reconcile savings

```text
Model change OR routing = original baseline − selected-plan list cost
Caching = selected-plan list cost − cost after caching actually used
Batch = cost after caching − cost after batch
Commitment = cost after batch − final cost

Monthly savings = model change + routing + caching + batch + commitment
Annual savings = monthly savings × 12
```

Model-change and routing contributions are mutually exclusive. A higher list-price model can still win after discounts; show its negative model-change contribution as added cost.

### Caching and batch example

Haiku 5.5: 100 requests, 2,000 input and 1,000 output tokens each, 50% repeated prefix, 80% cache hits, and 100% batch eligibility.

| Stage                           | Monthly cost |
| ------------------------------- | -----------: |
| Uncached baseline               |     $0.07000 |
| After caching, including writes |     $0.06330 |
| After batch                     |     $0.03165 |

Caching saves $0.00670; batch then saves $0.03165. Total: **$0.03835**. Adding the standalone $0.035 batch saving to caching would double-count part of the reduction. A regression test checks this example.

### Routing and commitment example

Astra: 10,000 requests, 1,000 input and 250 output tokens each, without caching or batch.

| Stage                                  | Monthly cost |
| -------------------------------------- | -----------: |
| Original baseline                      |      $180.00 |
| Route 3,000 requests to DeepSeek Flash |        $1.80 |
| Retain 7,000 requests on Astra         |      $126.00 |
| Combined routing plan                  |      $127.80 |
| After assumed 20% commitment           |      $102.24 |

Routing saves $52.20; commitment saves $25.56. Total: **$77.76**.

## Precision and limits

Amounts use integer nanodollars. Percentage batch charges round upward by at most one nanodollar per pool; commitment savings round down. Display rounding happens last, with positive sub-cent costs shown as `<$0.01`.

Combined savings are hidden if any workload is unpriced, exceeds reviewed limits, or has a quality gap. Estimates exclude taxes, regional premiums, tools, migration/evaluation effort, router overhead, retries, and changed token lengths. Test model quality and routing assumptions on real prompts before switching.
