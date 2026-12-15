import { describe, expect, it } from "vitest";
import { calculateCurrentCost } from "./cost-engine";
import { modelCatalog } from "./model-catalog";
import {
  fitsProfile,
  minimumTier,
  profileFor,
  REVIEWED_OUTPUT_LIMIT,
} from "./model-tiers";
import { recommendModels, recommendWorkloads } from "./recommendations";
import { createWorkload, qualities, tasks, type Workload } from "./workload";

function workload(patch: Partial<Workload> = {}): Workload {
  return { ...createWorkload(), model: "gpt-6.3-astra", ...patch };
}

function reviewed(line: Workload) {
  const result = recommendModels(line);
  if (result.status === "unavailable") throw new Error(result.reason);
  return result;
}

describe("model recommendations", () => {
  it("selects the cheapest eligible model and calculates monthly and annual savings", () => {
    const report = recommendWorkloads([workload()]);
    const result = reviewed(workload());
    expect(result.status).toBe("switch");
    expect(result.chosen.quote.model.id).toBe("deepseek-flash");
    expect(result.options).toHaveLength(3);
    // Current $180, alternative $6, model savings $174/month or $2,088/year.
    expect(report.currentNanodollars).toBe(180_000_000_000n);
    expect(report.proposedNanodollars).toBe(6_000_000_000n);
    expect(report.monthlySavings).toBe(174_000_000_000n);
    expect(report.annualSavings).toBe(2_088_000_000_000n);
    expect(report.complete).toBe(true);
  });

  it("uses task-specific tiers rather than treating a model as equally suited to every task", () => {
    const chat = reviewed(workload());
    const extraction = reviewed(
      workload({ task: "Classification / extraction" }),
    );
    expect(
      chat.options.some((option) => option.quote.model.id === "gpt-6-luna"),
    ).toBe(false);
    expect(extraction.chosen.quote.model.id).toBe("gpt-6-luna");
    expect(extraction.chosen.tier).toBe(2);
  });

  it("enforces frontier requirements even when lower-tier models cost less", () => {
    const result = reviewed(
      workload({ quality: "Must stay frontier", task: "Code generation" }),
    );
    expect(result.requiredTier).toBe(3);
    expect(result.options.every((option) => option.tier === 3)).toBe(true);
    expect(result.chosen.quote.model.id).toBe("gemini-4-neon");
  });

  it("allows economy models when the user chooses cheapest that works", () => {
    const result = reviewed(
      workload({
        task: "Classification / extraction",
        quality: "Cheapest that works",
      }),
    );
    expect(result.chosen.quote.model.id).toBe("ministral-3b-2512");
    expect(result.chosen.quote.totalNanodollars).toBe(1_250_000_000n);
  });

  it("keeps a balanced floor for multi-step agents and excludes unrated tasks", () => {
    const result = reviewed(
      workload({
        task: "Agentic / multi-step",
        quality: "Cheapest that works",
      }),
    );
    expect(result.requiredTier).toBe(2);
    expect(result.options.every((option) => option.tier >= 2)).toBe(true);
    const code = reviewed(
      workload({ task: "Code generation", quality: "Cheapest that works" }),
    );
    expect(
      code.options.some(
        (option) => option.quote.model.id === "ministral-3b-2512",
      ),
    ).toBe(false);
  });

  it("retains an already-efficient current model without inventing savings", () => {
    const result = reviewed(
      workload({
        provider: "Mistral",
        model: "ministral-3b-2512",
        task: "Classification / extraction",
        quality: "Cheapest that works",
      }),
    );
    expect(result.status).toBe("keep");
    expect(result.chosen.isCurrent).toBe(true);
    expect(result.monthlySavings).toBe(0n);
  });

  it("prefers the current model when another provider has an equal cost", () => {
    const result = reviewed(
      workload({
        provider: "Anthropic",
        model: "claude-haiku-5-5",
        task: "Classification / extraction",
      }),
    );
    expect(result.status).toBe("keep");
    expect(result.chosen.quote.model.id).toBe("claude-haiku-5-5");
    expect(result.monthlySavings).toBe(0n);
  });

  it("reports a quality gap instead of calling an underqualified cheap setup efficient", () => {
    const result = reviewed(
      workload({
        provider: "Mistral",
        model: "ministral-3b-2512",
        quality: "Must stay frontier",
      }),
    );
    expect(result.status).toBe("quality-gap");
    expect(result.chosen.quote.totalNanodollars).toBeGreaterThan(
      result.baseline.totalNanodollars,
    );
    expect(result.monthlySavings).toBe(0n);
  });

  it("filters models that cannot fit the full request context", () => {
    const result = reviewed(
      workload({ inputTokens: 300000, task: "Classification / extraction" }),
    );
    expect(
      result.options.some(
        (option) =>
          option.quote.model.provider === "Mistral" &&
          option.quote.model.id !== "mistral-large-4-0",
      ),
    ).toBe(false);
    expect(
      result.options.some(
        (option) => option.quote.model.id === "Qwen/Qwen3.5-9B",
      ),
    ).toBe(false);
    expect(
      result.options.every((option) =>
        fitsProfile(workload({ inputTokens: 300000 }), option.profile),
      ),
    ).toBe(true);
  });

  it("recalculates candidate long-prompt pricing before ranking", () => {
    const result = reviewed(
      workload({
        provider: "Anthropic",
        model: "claude-haiku-5-5",
        task: "Classification / extraction",
        inputTokens: 100001,
        outputTokens: 1000,
        requests: 1,
      }),
    );
    expect(result.baseline.longContext).toBe(true);
    expect(result.chosen.quote.model.id).toBe("gpt-6-luna");
    expect(result.chosen.quote.totalNanodollars).toBe(10_500_100n);
    expect(result.monthlySavings).toBe(42_000_400n);
  });

  it("checks current input limits separately from the context window", () => {
    expect(recommendModels(workload({ inputTokens: 922001 })).status).toBe(
      "unavailable",
    );
    expect(recommendModels(workload({ inputTokens: 1_000_000 })).status).toBe(
      "unavailable",
    );
  });

  it("reports requests outside the reviewed output envelope without claiming savings", () => {
    const result = recommendModels(
      workload({ outputTokens: REVIEWED_OUTPUT_LIMIT + 1 }),
    );
    expect(result.status).toBe("unavailable");
    expect(result.monthlySavings).toBe(0n);
    expect(
      recommendModels(workload({ outputTokens: REVIEWED_OUTPUT_LIMIT })).status,
    ).not.toBe("unavailable");
  });

  it("does not fabricate comparisons for unknown models or invalid input", () => {
    for (const line of [
      workload({ model: "old-model" }),
      workload({ requests: -1 }),
      workload({ provider: "Groq", model: "llama-3.3-70b-versatile" }),
    ]) {
      const result = recommendModels(line);
      expect(result.status).toBe("unavailable");
      expect(result.options).toEqual([]);
      expect(result.monthlySavings).toBe(0n);
    }
  });

  it("keeps zero-traffic workloads at zero without a needless model switch", () => {
    const result = reviewed(workload({ requests: 0 }));
    expect(result.status).toBe("keep");
    expect(result.chosen.isCurrent).toBe(true);
    expect(result.monthlySavings).toBe(0n);
  });

  it("marks combined savings incomplete for missing prices or quality gaps", () => {
    for (const extra of [
      workload({ model: "unknown" }),
      workload({
        provider: "Mistral",
        model: "ministral-3b-2512",
        quality: "Must stay frontier",
      }),
    ]) {
      const report = recommendWorkloads([workload(), extra]);
      expect(report.complete).toBe(false);
      expect(report.coveredCount).toBe(1);
      expect(report.monthlySavings).toBe(174_000_000_000n);
    }
    expect(recommendWorkloads([]).complete).toBe(false);
  });

  it("preserves the uncached baseline while applying supported optimizations", () => {
    const normal = reviewed(workload());
    const withLevers = reviewed(
      workload({ repeatedPrefix: 100, batchShare: 100 }),
    );
    expect(withLevers.baseline.totalNanodollars).toBe(
      normal.baseline.totalNanodollars,
    );
    expect(withLevers.chosen.optimization.totalNanodollars).toBe(
      3_648_000_000n,
    );
    expect(withLevers.monthlySavings).toBe(176_352_000_000n);
    expect(
      withLevers.contributions.modelChange +
        withLevers.contributions.caching +
        withLevers.contributions.batch,
    ).toBe(withLevers.monthlySavings);
  });

  it("leaves the entered workload unchanged and produces deterministic comparisons", () => {
    const line = workload();
    const before = JSON.stringify(line);
    const first = recommendModels(line);
    expect(recommendModels(line)).toEqual(first);
    expect(JSON.stringify(line)).toBe(before);
  });

  it("maintains eligibility, nonnegative savings, and accounting identities across all task/quality combinations", () => {
    for (const model of modelCatalog) {
      for (const task of tasks) {
        for (const quality of qualities) {
          const line = workload({
            provider: model.provider,
            model: model.id,
            task,
            quality,
          });
          const result = reviewed(line);
          expect(result.options.length).toBeLessThanOrEqual(3);
          expect(
            result.options.every(
              (option) =>
                option.tier >= minimumTier(line) &&
                fitsProfile(line, option.profile),
            ),
          ).toBe(true);
          expect(result.monthlySavings).toBeGreaterThanOrEqual(0n);
          if (result.status === "switch" || result.status === "keep") {
            expect(
              result.baseline.totalNanodollars -
                result.chosen.quote.totalNanodollars,
            ).toBe(result.monthlySavings);
          }
          expect(calculateCurrentCost(line)).toEqual(result.baseline);
        }
      }
    }
  });
});

describe("tier policy", () => {
  it("covers every priced model with a source and a tier for each task", () => {
    for (const model of modelCatalog) {
      const profile = profileFor(model);
      expect(profile?.source.startsWith("https://")).toBe(true);
      expect(profile?.rationale.length).toBeGreaterThan(0);
      for (const task of tasks)
        expect([0, 1, 2, 3]).toContain(profile?.tiers[task]);
    }
  });
});
