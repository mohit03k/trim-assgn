import { calculateCurrentCost, tokenCost, type CostQuote } from "./cost-engine";
import { optimizationPolicyFor, type CacheRule } from "./optimization-pricing";
import { DEFAULT_CACHE_HIT_RATE, type Workload } from "./workload";

type PricedQuote = Extract<CostQuote, { status: "priced" }>;
export type OptimizedQuote = {
  status: "priced";
  list: PricedQuote;
  afterCachingNanodollars: bigint;
  totalNanodollars: bigint;
  cachingSavings: bigint;
  batchSavings: bigint;
  eligiblePrefixTokens: number;
  cacheHitRate: number;
  cacheHits: number;
  cacheWrites: number;
  eligibleBatchRequests: number;
  batchedRequests: number;
  notes: string[];
};
export type OptimizationQuote =
  | OptimizedQuote
  | Extract<CostQuote, { status: "unpriced" }>;

function min(a: bigint, b: bigint) {
  return a < b ? a : b;
}

// Every pool starts cold. A miss pays the write rate for the reusable prefix,
// not both the ordinary input rate and a second write charge.
function cachedPool(
  line: Workload,
  quote: PricedQuote,
  requests: number,
  prefix: number,
  hitRate: number,
  rule?: CacheRule,
) {
  const base =
    tokenCost(requests, line.inputTokens, quote.rates.input) +
    tokenCost(requests, line.outputTokens, quote.rates.output);
  if (!rule || prefix === 0 || requests === 0)
    return { base, cost: base, hits: 0, writes: 0, rejected: false };
  const rates =
    quote.longContext && rule.longRates ? rule.longRates : rule.rates;
  const hits = Math.min(
    Math.floor((requests * hitRate) / 100),
    Math.max(0, requests - rule.coldRequests),
  );
  const writes = requests - hits;
  const cost =
    tokenCost(requests, line.inputTokens - prefix, quote.rates.input) +
    tokenCost(hits, prefix, rates.read) +
    tokenCost(writes, prefix, rates.write) +
    tokenCost(requests, line.outputTokens, quote.rates.output);
  return cost < base
    ? { base, cost, hits, writes, rejected: false }
    : { base, cost: base, hits: 0, writes: 0, rejected: true };
}

export function calculateOptimizedCost(line: Workload): OptimizationQuote {
  const list = calculateCurrentCost(line);
  if (list.status !== "priced") return list;
  const policy = optimizationPolicyFor(list.model);
  const rule = policy.cache;
  const hitRate = line.cacheHitRate ?? DEFAULT_CACHE_HIT_RATE;
  const notes: string[] = [];
  const repeated = Math.floor((line.inputTokens * line.repeatedPrefix) / 100);
  let prefix = rule
    ? Math.floor(
        Math.max(
          0,
          Math.min(repeated, line.inputTokens - (rule.uncachedTailTokens ?? 0)),
        ) / rule.blockSize,
      ) * rule.blockSize
    : 0;
  if (
    rule &&
    (prefix < rule.minPrefixTokens ||
      line.inputTokens < (rule.minInputTokens ?? 0))
  )
    prefix = 0;
  if (line.repeatedPrefix > 0) {
    if (!rule)
      notes.push(
        policy.cacheNote ??
          "No verified cache pricing; caching is not applied.",
      );
    else if (prefix === 0)
      notes.push(
        `Reusable input is below this model's reviewed cache threshold (${rule.minPrefixTokens.toLocaleString("en-US")} eligible tokens). No caching savings applied.`,
      );
    else notes.push(rule.note);
  }
  if (line.batchShare > 0 && !policy.batch)
    notes.push(
      policy.batchNote ??
        "No verified batch discount; batching is not applied.",
    );

  const requestedDelayed = Math.floor((line.requests * line.batchShare) / 100);
  const delayed = policy.batch ? requestedDelayed : 0;
  const realtime = line.requests - delayed;
  const realPool = cachedPool(line, list, realtime, prefix, hitRate, rule);
  const delayedPool = cachedPool(line, list, delayed, prefix, hitRate, rule);
  if (realPool.rejected || delayedPool.rejected)
    notes.push(
      "Caching would not reduce this pool's cost after cache writes, so it is skipped.",
    );
  const batchBase = policy.batch?.stacksWithCache
    ? delayedPool.cost
    : delayedPool.base;
  // Round a batch charge upward to the nearest nanodollar, never to a cent.
  const batchCost = policy.batch
    ? (batchBase * BigInt(policy.batch.priceBasisPoints) + 9999n) / 10000n
    : delayedPool.cost;
  const useBatch = Boolean(
    policy.batch && delayed > 0 && batchCost < delayedPool.cost,
  );
  const delayedKeepsCache = !useBatch || Boolean(policy.batch?.stacksWithCache);
  const cachingSavings =
    realPool.base -
    realPool.cost +
    (delayedKeepsCache ? delayedPool.base - delayedPool.cost : 0n);
  const afterCachingNanodollars = list.totalNanodollars - cachingSavings;
  const totalNanodollars =
    realPool.cost +
    (useBatch ? min(batchCost, delayedPool.cost) : delayedPool.cost);
  const batchSavings = afterCachingNanodollars - totalNanodollars;
  if (delayed > 0 && policy.batch) {
    notes.push(policy.batch.note);
    if (!useBatch)
      notes.push(
        "Caching is at least as cheap for the delayed pool, so batching is not applied.",
      );
  }
  return {
    status: "priced",
    list,
    afterCachingNanodollars,
    totalNanodollars,
    cachingSavings,
    batchSavings,
    eligiblePrefixTokens: prefix,
    cacheHitRate: hitRate,
    cacheHits: realPool.hits + (delayedKeepsCache ? delayedPool.hits : 0),
    cacheWrites: realPool.writes + (delayedKeepsCache ? delayedPool.writes : 0),
    eligibleBatchRequests: requestedDelayed,
    batchedRequests: useBatch ? delayed : 0,
    notes,
  };
}
