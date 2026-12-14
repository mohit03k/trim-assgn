import { describe, expect, it } from "vitest";
import {
  calculateCurrentCost,
  calculateCurrentSpend,
  formatCost,
} from "./cost-engine";
import { modelCatalog, modelsForProvider } from "./model-catalog";
import { createWorkload, parseSavedWorkloads, type Workload } from "./workload";

function workload(patch: Partial<Workload> = {}): Workload {
  return { ...createWorkload(), model: "gpt-6.3-astra", ...patch };
}

function priced(line: Workload) {
  const quote = calculateCurrentCost(line);
  if (quote.status !== "priced") throw new Error(quote.reason);
  return quote;
}

describe("current list-price cost", () => {
  it("prices input and output separately using monthly traffic", () => {
    // 10M input at $8/M + 2.5M output at $40/M = $180.
    const quote = priced(workload());
    expect(quote.inputNanodollars).toBe(80_000_000_000n);
    expect(quote.outputNanodollars).toBe(100_000_000_000n);
    expect(formatCost(quote.totalNanodollars)).toBe("$180.00");
  });

  it("uses the output rate for an output-only workload", () => {
    expect(
      priced(workload({ inputTokens: 0, requests: 100, outputTokens: 1000 }))
        .totalNanodollars,
    ).toBe(4_000_000_000n);
  });

  it("returns zero for zero traffic", () => {
    expect(priced(workload({ requests: 0 })).totalNanodollars).toBe(0n);
    expect(formatCost(0n)).toBe("$0.00");
  });

  it("does not apply potential savings to the current-spend baseline", () => {
    expect(
      priced(workload({ repeatedPrefix: 100, batchShare: 100 }))
        .totalNanodollars,
    ).toBe(priced(workload()).totalNanodollars);
  });

  it("preserves sub-cent costs and sums them before display rounding", () => {
    const line = workload({ requests: 1, inputTokens: 1, outputTokens: 0 });
    expect(formatCost(priced(line).totalNanodollars)).toBe("<$0.01");
    const spend = calculateCurrentSpend(
      Array.from({ length: 20 }, () => ({
        ...line,
        id: crypto.randomUUID(),
        requests: 1000,
      })),
    );
    expect(formatCost(spend.subtotalNanodollars)).toBe("$0.16");
  });

  it("applies OpenAI long-context rates only above the threshold, to the whole request", () => {
    const at = priced(
      workload({ requests: 1, inputTokens: 272000, outputTokens: 1000 }),
    );
    const above = priced(
      workload({ requests: 1, inputTokens: 272001, outputTokens: 1000 }),
    );
    expect(at.longContext).toBe(false);
    expect(at.totalNanodollars).toBe(2_216_000_000n);
    expect(above.longContext).toBe(true);
    expect(above.inputNanodollars).toBe(4_352_016_000n);
    expect(above.outputNanodollars).toBe(60_000_000n);
  });

  it("applies Haiku's separate long-prompt input and output rates", () => {
    const line = workload({
      provider: "Anthropic",
      model: "claude-haiku-5-5",
      requests: 1,
      inputTokens: 100000,
      outputTokens: 1000,
    });
    expect(priced(line).totalNanodollars).toBe(10_500_000n);
    expect(priced({ ...line, inputTokens: 100001 }).totalNanodollars).toBe(
      52_500_500n,
    );
  });

  it("marks missing, unknown, and mismatched provider/model pairs as unpriced", () => {
    for (const line of [
      workload({ model: "" }),
      workload({ model: "old-model" }),
      workload({ provider: "Google" }),
      workload({ provider: "Groq", model: "llama-3.3-70b-versatile" }),
    ]) {
      expect(calculateCurrentCost(line).status).toBe("unpriced");
    }
  });

  it("does not present a partial subtotal as a complete estimate", () => {
    const spend = calculateCurrentSpend([
      workload(),
      workload({ model: "unknown" }),
    ]);
    expect(spend.complete).toBe(false);
    expect(spend.pricedCount).toBe(1);
    expect(spend.subtotalNanodollars).toBe(180_000_000_000n);
    expect(calculateCurrentSpend([]).complete).toBe(false);
  });

  it("rejects invalid numerical inputs before BigInt arithmetic", () => {
    for (const requests of [
      -1,
      0.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      1e12,
    ]) {
      expect(calculateCurrentCost(workload({ requests })).status).toBe(
        "unpriced",
      );
    }
  });

  it("keeps an old saved model without silently switching its price", () => {
    const old = workload({ model: "my-previous-model" });
    const restored = parseSavedWorkloads(JSON.stringify([old]));
    expect(restored?.[0].model).toBe(old.model);
    expect(calculateCurrentCost(restored![0]).status).toBe("unpriced");
  });
});

describe("verified catalog", () => {
  it("has prices from six providers and no duplicate provider/model pairs", () => {
    expect(new Set(modelCatalog.map((model) => model.provider)).size).toBe(6);
    expect(
      new Set(modelCatalog.map((model) => `${model.provider}:${model.id}`))
        .size,
    ).toBe(modelCatalog.length);
    expect(modelsForProvider("Together").length).toBeGreaterThanOrEqual(3);
    expect(modelsForProvider("Groq")).toEqual([]);
  });

  it("can calculate every catalog entry at both ordinary and long prompt lengths", () => {
    for (const model of modelCatalog) {
      for (const inputTokens of [1000, 300000]) {
        const quote = priced(
          workload({ provider: model.provider, model: model.id, inputTokens }),
        );
        expect(quote.totalNanodollars).toBeGreaterThan(0n);
        expect(model.source.startsWith("https://")).toBe(true);
      }
    }
  });
});
