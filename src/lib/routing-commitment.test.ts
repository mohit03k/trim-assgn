import { describe, expect, it } from "vitest";
import { calculateOptimizedCost } from "./optimization-engine";
import { minimumTier } from "./model-tiers";
import { recommendModels, recommendWorkloads } from "./recommendations";
import {
  createWorkload,
  isWorkload,
  parseSavedWorkloads,
  type Workload,
} from "./workload";

const workload = (patch: Partial<Workload> = {}): Workload => ({
  ...createWorkload(),
  model: "gpt-6.3-astra",
  ...patch,
});
function reviewed(line: Workload) {
  const result = recommendModels(line);
  if (result.status === "unavailable") throw new Error(result.reason);
  return result;
}
const sum = (values: Record<string, bigint>) =>
  Object.values(values).reduce((a, b) => a + b, 0n);

describe("routing and commitment", () => {
  it("moves only the entered share and keeps the remainder on the original model", () => {
    const result = reviewed(workload({ routingShare: 30 }));
    expect(result.chosen.routing?.easyRequests).toBe(3000);
    expect(result.chosen.routing?.retainedRequests).toBe(7000);
    expect(result.chosen.totalNanodollars).toBe(127_800_000_000n);
    expect(result.contributions.routing).toBe(52_200_000_000n);
    expect(result.contributions.modelChange).toBe(0n);
    expect(result.monthlySavings).toBe(sum(result.contributions));
  });
  it("runs cache and batch estimates separately for both routing legs before commitment", () => {
    const line = workload({
      requests: 101,
      inputTokens: 2000,
      routingShare: 33,
      repeatedPrefix: 80,
      cacheHitRate: 90,
      batchShare: 47,
      committedCapacity: true,
    });
    const result = reviewed(line);
    const route = result.chosen.routing!;
    expect(route.easyRequests).toBe(33);
    expect(route.retainedRequests).toBe(68);
    const easy = calculateOptimizedCost({
      ...line,
      provider: result.chosen.quote.model.provider,
      model: result.chosen.quote.model.id,
      requests: 33,
    });
    const retained = calculateOptimizedCost({ ...line, requests: 68 });
    if (easy.status !== "priced" || retained.status !== "priced")
      throw new Error("Unpriced leg");
    const preCommit = easy.totalNanodollars + retained.totalNanodollars;
    expect(result.chosen.committedSavings).toBe(preCommit / 5n);
    expect(result.chosen.totalNanodollars).toBe(preCommit - preCommit / 5n);
    expect(result.monthlySavings).toBe(sum(result.contributions));
  });
  it("applies 20% to remaining spend, never to the original baseline again", () => {
    const result = reviewed(workload({ committedCapacity: true }));
    expect(result.chosen.totalNanodollars).toBe(4_800_000_000n);
    expect(result.contributions.committed).toBe(1_200_000_000n);
    expect(result.monthlySavings).toBe(175_200_000_000n);
  });
  it("never lowers frontier eligibility for an assumed easy share", () => {
    const line = workload({ routingShare: 30, quality: "Must stay frontier" });
    const result = reviewed(line);
    expect(
      result.options.every((option) => option.tier >= minimumTier(line)),
    ).toBe(true);
    expect(result.chosen.routing?.retained.list.model.id).toBe(line.model);
  });
  it("rejects routing that would retain a model below the selected quality tier", () => {
    expect(
      recommendModels(
        workload({
          provider: "Mistral",
          model: "ministral-3b-2512",
          quality: "Must stay frontier",
          routingShare: 30,
        }),
      ).status,
    ).toBe("unavailable");
  });
  it("retains current traffic when no cheaper eligible routing target exists", () => {
    const result = reviewed(
      workload({
        provider: "Mistral",
        model: "ministral-3b-2512",
        task: "Classification / extraction",
        quality: "Cheapest that works",
        routingShare: 50,
      }),
    );
    expect(result.chosen.isCurrent).toBe(true);
    expect(result.chosen.routing).toBeUndefined();
    expect(result.monthlySavings).toBe(0n);
  });
  it("floors routed requests without losing or duplicating traffic", () => {
    const result = reviewed(workload({ requests: 3, routingShare: 50 }));
    expect(result.chosen.routing?.easyRequests).toBe(1);
    expect(result.chosen.routing?.retainedRequests).toBe(2);
    const all = reviewed(workload({ routingShare: 100 }));
    expect(all.chosen.routing?.retainedRequests).toBe(0);
    const zero = reviewed(
      workload({ requests: 0, routingShare: 100, committedCapacity: true }),
    );
    expect(zero.chosen.totalNanodollars).toBe(0n);
    expect(sum(zero.contributions)).toBe(0n);
  });
  it("keeps old drafts compatible and rejects malformed new assumptions", () => {
    const { routingShare, committedCapacity, ...legacy } = workload();
    expect(routingShare).toBe(0);
    expect(committedCapacity).toBe(false);
    expect(parseSavedWorkloads(JSON.stringify([legacy]))).not.toBeNull();
    for (const routingShare of [-1, 101, 1.5, "30"])
      expect(isWorkload({ ...legacy, routingShare })).toBe(false);
    expect(isWorkload({ ...legacy, committedCapacity: "true" })).toBe(false);
  });
  it("reconciles all five contributions across workloads and annual totals", () => {
    const report = recommendWorkloads([
      workload({
        routingShare: 30,
        committedCapacity: true,
        repeatedPrefix: 100,
      }),
      workload({ batchShare: 70, committedCapacity: true }),
    ]);
    expect(report.complete).toBe(true);
    expect(report.currentNanodollars - report.proposedNanodollars).toBe(
      sum(report.contributions),
    );
    expect(report.monthlySavings).toBe(sum(report.contributions));
    expect(report.annualSavings).toBe(report.monthlySavings * 12n);
  });
});
