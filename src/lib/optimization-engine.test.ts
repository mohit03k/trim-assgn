import { describe, expect, it } from "vitest";
import { modelCatalog } from "./model-catalog";
import { calculateOptimizedCost } from "./optimization-engine";
import { recommendModels, recommendWorkloads } from "./recommendations";
import { createWorkload, parseSavedWorkloads, type Workload } from "./workload";

function line(patch: Partial<Workload> = {}): Workload {
  return {
    ...createWorkload(),
    provider: "Anthropic",
    model: "claude-haiku-5-5",
    requests: 100,
    inputTokens: 2000,
    outputTokens: 1000,
    repeatedPrefix: 50,
    cacheHitRate: 80,
    ...patch,
  };
}
function optimized(workload: Workload) {
  const result = calculateOptimizedCost(workload);
  if (result.status !== "priced") throw new Error(result.reason);
  return result;
}

describe("caching and batch costs", () => {
  it("charges variable input, cache reads, cache writes, and output separately", () => {
    const result = optimized(line());
    // $0.01 variable input + $0.0008 reads + $0.0025 writes + $0.05 output.
    expect(result.list.totalNanodollars).toBe(70_000_000n);
    expect(result.totalNanodollars).toBe(63_300_000n);
    expect(result.cachingSavings).toBe(6_700_000n);
    expect(result.cacheHits).toBe(80);
    expect(result.cacheWrites).toBe(20);
  });

  it("proves caching and batch discounts are not double-counted", () => {
    const result = optimized(line({ batchShare: 100 }));
    expect(result.afterCachingNanodollars).toBe(63_300_000n);
    expect(result.totalNanodollars).toBe(31_650_000n);
    expect(result.cachingSavings).toBe(6_700_000n);
    expect(result.batchSavings).toBe(31_650_000n);
    expect(result.cachingSavings + result.batchSavings).toBe(
      result.list.totalNanodollars - result.totalNanodollars,
    );
    // Adding a standalone 50% batch saving would incorrectly claim $0.0417.
    expect(result.cachingSavings + result.batchSavings).not.toBe(41_700_000n);
  });

  it("only discounts the share that can wait", () => {
    const result = optimized(
      line({
        provider: "OpenAI",
        model: "gpt-6.3-astra",
        inputTokens: 1000,
        outputTokens: 250,
        repeatedPrefix: 0,
        batchShare: 25,
      }),
    );
    expect(result.batchedRequests).toBe(25);
    expect(result.totalNanodollars).toBe(1_575_000_000n);
    expect(result.batchSavings).toBe(225_000_000n);
    expect(result.cachingSavings).toBe(0n);
  });

  it("partitions real-time and delayed requests without duplicating traffic", () => {
    const result = optimized(line({ batchShare: 50 }));
    expect(result.batchedRequests).toBe(50);
    expect(result.cacheHits + result.cacheWrites).toBe(100);
    expect(result.cachingSavings).toBe(6_700_000n);
    expect(result.batchSavings).toBe(15_825_000n);
    expect(result.totalNanodollars).toBe(47_475_000n);
  });

  it("skips cache plans that cost more because hits are too rare", () => {
    const result = optimized(line({ cacheHitRate: 0 }));
    expect(result.totalNanodollars).toBe(result.list.totalNanodollars);
    expect(result.cacheHits).toBe(0);
    expect(result.cacheWrites).toBe(0);
    expect(result.notes.join(" ")).toContain("after cache writes");
  });

  it("does not invent a free first cache hit even at a requested 100% hit rate", () => {
    const one = optimized(line({ requests: 1, cacheHitRate: 100 }));
    expect(one.cachingSavings).toBe(0n);
    expect(one.cacheHits).toBe(0);
    const many = optimized(line({ requests: 10, cacheHitRate: 100 }));
    expect(many.cacheHits).toBe(9);
    expect(many.cacheWrites).toBe(1);
  });

  it("honors prefix thresholds and exact eligibility boundaries", () => {
    const below = optimized(line({ inputTokens: 1022 }));
    const at = optimized(line({ inputTokens: 1024 }));
    expect(below.eligiblePrefixTokens).toBe(0);
    expect(below.cachingSavings).toBe(0n);
    expect(at.eligiblePrefixTokens).toBe(512);
    expect(at.cachingSavings).toBeGreaterThan(0n);
    expect(
      optimized(
        line({
          provider: "OpenAI",
          model: "gpt-6-luna",
          inputTokens: 1023,
          repeatedPrefix: 100,
        }),
      ).eligiblePrefixTokens,
    ).toBe(0);
  });

  it("rounds Mistral's reusable prefix down to whole 64-token cache blocks", () => {
    const result = optimized(
      line({
        provider: "Mistral",
        model: "mistral-large-4-0",
        inputTokens: 1000,
        repeatedPrefix: 75,
      }),
    );
    expect(result.eligiblePrefixTokens).toBe(704);
  });

  it("uses cache and normal prices for the same long-context tier", () => {
    const openai = optimized(
      line({
        provider: "OpenAI",
        model: "gpt-6.3-astra",
        requests: 10,
        inputTokens: 300000,
        outputTokens: 0,
        repeatedPrefix: 100,
      }),
    );
    expect(openai.list.longContext).toBe(true);
    expect(openai.totalNanodollars).toBe(13_920_000_000n);
    const haiku = optimized(
      line({ requests: 10, inputTokens: 100001, outputTokens: 0 }),
    );
    expect(haiku.totalNanodollars).toBe(332_505_000n);
  });

  it("leaves Google's recomputed tail uncached", () => {
    const result = optimized(
      line({
        provider: "Google",
        model: "gemini-4-carbon",
        inputTokens: 8192,
        repeatedPrefix: 100,
      }),
    );
    expect(result.eligiblePrefixTokens).toBe(6142);
    expect(
      optimized(
        line({
          provider: "Google",
          model: "gemini-4-carbon",
          inputTokens: 5000,
          repeatedPrefix: 100,
        }),
      ).cachingSavings,
    ).toBe(0n);
  });

  it("keeps Google cache discounts on the verified batch tier", () => {
    const current = optimized(
      line({
        provider: "Google",
        model: "gemini-4-carbon",
        inputTokens: 8192,
        repeatedPrefix: 100,
      }),
    );
    const batch = optimized(
      line({
        provider: "Google",
        model: "gemini-4-carbon",
        inputTokens: 8192,
        repeatedPrefix: 100,
        batchShare: 100,
      }),
    );
    expect(batch.totalNanodollars).toBe((current.totalNanodollars + 1n) / 2n);
    expect(batch.cachingSavings).toBe(current.cachingSavings);
  });

  it("selects cache-only when unverified stacking would make batching less economical", () => {
    const result = optimized(
      line({
        provider: "Mistral",
        model: "mistral-large-4-0",
        inputTokens: 1000,
        outputTokens: 0,
        repeatedPrefix: 100,
        cacheHitRate: 90,
        batchShare: 100,
      }),
    );
    expect(result.totalNanodollars).toBe(15_568_000n);
    expect(result.batchedRequests).toBe(0);
    expect(result.batchSavings).toBe(0n);
  });

  it("credits batch-only when the selected plan does not actually use caching", () => {
    const result = optimized(
      line({
        provider: "Mistral",
        model: "mistral-large-4-0",
        inputTokens: 1000,
        outputTokens: 1000,
        repeatedPrefix: 100,
        cacheHitRate: 20,
        batchShare: 100,
      }),
    );
    expect(result.totalNanodollars).toBe(140_000_000n);
    expect(result.cachingSavings).toBe(0n);
    expect(result.cacheHits).toBe(0);
    expect(result.cacheWrites).toBe(0);
    expect(result.batchSavings).toBe(140_000_000n);
  });

  it("does not manufacture savings for unpublished cache or batch prices", () => {
    const result = optimized(
      line({ provider: "Together", model: "Qwen/Qwen3.5-9B", batchShare: 100 }),
    );
    expect(result.totalNanodollars).toBe(result.list.totalNanodollars);
    expect(result.cachingSavings).toBe(0n);
    expect(result.batchSavings).toBe(0n);
    expect(result.eligibleBatchRequests).toBe(100);
    expect(result.notes).toHaveLength(2);
  });

  it("counts two initial misses for a new DeepSeek shared prefix", () => {
    const result = optimized(
      line({
        provider: "DeepSeek",
        model: "deepseek-flash",
        requests: 3,
        repeatedPrefix: 100,
        cacheHitRate: 100,
      }),
    );
    expect(result.cacheHits).toBe(1);
    expect(result.cacheWrites).toBe(2);
    expect(
      optimized(
        line({
          provider: "DeepSeek",
          model: "deepseek-flash",
          requests: 2,
          cacheHitRate: 100,
        }),
      ).cachingSavings,
    ).toBe(0n);
  });

  it("preserves old drafts with a documented default and rejects invalid cache-hit rates", () => {
    const legacy = line();
    delete legacy.cacheHitRate;
    const restored = parseSavedWorkloads(JSON.stringify([legacy]));
    expect(restored).not.toBeNull();
    expect(optimized(restored![0]).cacheHitRate).toBe(80);
    for (const cacheHitRate of [-1, 101, 0.5, Number.NaN])
      expect(calculateOptimizedCost(line({ cacheHitRate })).status).toBe(
        "unpriced",
      );
  });

  it("floors fractional batch requests and keeps a zero workload at zero", () => {
    const fractional = optimized(
      line({ requests: 3, repeatedPrefix: 0, batchShare: 50 }),
    );
    expect(fractional.batchedRequests).toBe(1);
    const empty = optimized(line({ requests: 0, batchShare: 100 }));
    expect(empty.totalNanodollars).toBe(0n);
    expect(empty.cachingSavings + empty.batchSavings).toBe(0n);
  });

  it("keeps every catalog model's plan bounded and reconciled at percentage extremes", () => {
    for (const model of modelCatalog)
      for (const repeatedPrefix of [0, 100])
        for (const batchShare of [0, 100])
          for (const cacheHitRate of [0, 100]) {
            const result = optimized(
              line({
                provider: model.provider,
                model: model.id,
                inputTokens: 8192,
                repeatedPrefix,
                batchShare,
                cacheHitRate,
              }),
            );
            expect(result.totalNanodollars).toBeGreaterThanOrEqual(0n);
            expect(result.totalNanodollars).toBeLessThanOrEqual(
              result.list.totalNanodollars,
            );
            expect(result.cachingSavings).toBeGreaterThanOrEqual(0n);
            expect(result.batchSavings).toBeGreaterThanOrEqual(0n);
            expect(result.list.totalNanodollars - result.totalNanodollars).toBe(
              result.cachingSavings + result.batchSavings,
            );
          }
  });
});

describe("optimization-aware recommendations", () => {
  it("ranks by final cost even when the cheapest list-price model differs", () => {
    const workload = line({
      provider: "OpenAI",
      model: "gpt-6.3-astra",
      requests: 10000,
      inputTokens: 1000,
      outputTokens: 500,
      repeatedPrefix: 0,
      task: "Chat",
      batchShare: 100,
    });
    const normal = recommendModels({ ...workload, batchShare: 0 });
    const result = recommendModels(workload);
    if (normal.status === "unavailable" || result.status === "unavailable")
      throw new Error("Expected priced recommendations");
    expect(normal.chosen.quote.model.id).toBe("deepseek-flash");
    expect(result.chosen.quote.model.id).toBe("mistral-large-4-0");
    expect(result.chosen.optimization.totalNanodollars).toBe(8_750_000_000n);
  });

  it("exposes a higher model list cost instead of hiding it in the savings chart", () => {
    const workload = line({
      provider: "DeepSeek",
      model: "deepseek-flash",
      requests: 10000,
      inputTokens: 1000,
      outputTokens: 500,
      repeatedPrefix: 0,
      task: "Chat",
      batchShare: 100,
    });
    const result = recommendModels(workload);
    if (result.status === "unavailable") throw new Error(result.reason);
    expect(result.contributions.modelChange).toBe(-8_500_000_000n);
    expect(result.contributions.batch).toBe(8_750_000_000n);
    expect(result.monthlySavings).toBe(250_000_000n);
    expect(
      result.contributions.modelChange +
        result.contributions.caching +
        result.contributions.batch,
    ).toBe(result.monthlySavings);
  });

  it("can keep the current model while finding batch savings", () => {
    const result = recommendModels(
      line({
        provider: "Mistral",
        model: "ministral-3b-2512",
        task: "Classification / extraction",
        quality: "Cheapest that works",
        requests: 10000,
        inputTokens: 1000,
        outputTokens: 250,
        repeatedPrefix: 0,
        batchShare: 100,
      }),
    );
    expect(result.status).toBe("optimize");
    if (result.status === "unavailable") throw new Error(result.reason);
    expect(result.chosen.isCurrent).toBe(true);
    expect(result.contributions.modelChange).toBe(0n);
    expect(result.monthlySavings).toBe(625_000_000n);
  });

  it("reconciles the aggregate chart and yearly savings across workloads", () => {
    const report = recommendWorkloads([
      line({ task: "Classification / extraction", batchShare: 100 }),
      line({ model: "claude-opus-5-5", task: "Chat", batchShare: 50 }),
    ]);
    expect(report.complete).toBe(true);
    expect(report.currentNanodollars - report.proposedNanodollars).toBe(
      report.monthlySavings,
    );
    expect(
      report.contributions.modelChange +
        report.contributions.caching +
        report.contributions.batch,
    ).toBe(report.monthlySavings);
    expect(report.annualSavings).toBe(report.monthlySavings * 12n);
  });
});
