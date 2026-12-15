import { describe, expect, it } from "vitest";
import { reportLine } from "../test/report-fixture";
import { createReportSnapshot } from "./server/report-snapshot";
import {
  deserializeSavedReport,
  saveReportRequestSchema,
  serializeSavedReport,
} from "./saved-report";

describe("saved report snapshots", () => {
  it("computes authoritative totals and strips private names and original draft IDs", () => {
    const line = reportLine();
    const saved = createReportSnapshot([line])!;
    expect(saved.report.monthlySavings).toBe(174_000_000_000n);
    expect(saved.id).toMatch(/^[a-f0-9]{32}$/);
    expect(saved.lines[0].name).toBe("");
    const json = serializeSavedReport(saved);
    expect(json).not.toContain("Acme");
    expect(json).not.toContain("founder@example.com");
    expect(json).not.toContain(line.id);
    expect(line.name).toContain("Acme");
  });
  it("preserves exact monetary values, all five levers, and both routing legs through JSON", () => {
    const saved = createReportSnapshot([
      {
        ...reportLine(),
        routingShare: 30,
        repeatedPrefix: 100,
        batchShare: 50,
        committedCapacity: true,
      },
    ])!;
    const restored = deserializeSavedReport(serializeSavedReport(saved));
    expect(restored).toEqual(saved);
    expect(
      restored.report.results[0].recommendation.chosen.routing
        ?.retainedRequests,
    ).toBe(7000);
    expect(typeof restored.report.monthlySavings).toBe("bigint");
  });
  it("preserves negative model-change contributions without rounding them away", () => {
    const saved = createReportSnapshot([
      {
        ...reportLine(),
        provider: "DeepSeek",
        model: "deepseek-flash",
        outputTokens: 500,
        batchShare: 100,
      },
    ])!;
    expect(
      deserializeSavedReport(serializeSavedReport(saved)).report.contributions
        .modelChange,
    ).toBe(-8_500_000_000n);
  });
  it("captures the pricing, cache/batch policies, tier evidence, and calculation version", () => {
    const saved = createReportSnapshot([reportLine()])!;
    expect(saved.context.pricesCheckedAt).toBe("2026-12-14");
    expect(
      saved.context.policies["OpenAI:gpt-6.3-astra"].cache?.rates.read,
    ).toBe(0.4);
    expect(
      saved.report.results[0].recommendation.chosen.profile.source,
    ).toMatch(/^https:/);
    expect(saved.context.engineVersion).toBe("2026-12-16.1");
  });
  it("refuses incomplete or quality-gap reports while accepting honest zero savings", () => {
    expect(
      createReportSnapshot([{ ...reportLine(), model: "unknown" }]),
    ).toBeNull();
    expect(
      createReportSnapshot([
        {
          ...reportLine(),
          provider: "Mistral",
          model: "ministral-3b-2512",
          quality: "Must stay frontier",
        },
      ]),
    ).toBeNull();
    expect(
      createReportSnapshot([{ ...reportLine(), requests: 0 }])?.report
        .monthlySavings,
    ).toBe(0n);
  });
  it("rejects supplied totals, contact fields, duplicate IDs, and malformed workload inputs", () => {
    const line = reportLine();
    for (const input of [
      { workloads: [line], monthlySavings: 0 },
      { workloads: [line], email: "private@example.com" },
      { workloads: [{ ...line, company: "Acme" }] },
      { workloads: [line, line] },
      { workloads: [{ ...line, requests: -1 }] },
      { workloads: [] },
    ])
      expect(saveReportRequestSchema.safeParse(input).success).toBe(false);
  });
  it("rejects corrupt data, unsupported versions, and monetary markers", () => {
    const json = serializeSavedReport(createReportSnapshot([reportLine()])!);
    expect(() => deserializeSavedReport("not JSON")).toThrow();
    expect(() =>
      deserializeSavedReport(json.replace('"version":1', '"version":2')),
    ).toThrow();
    expect(() =>
      deserializeSavedReport(
        json.replace('"$nanodollars":"', '"$nanodollars":"oops'),
      ),
    ).toThrow();
    expect(() =>
      deserializeSavedReport(
        json.replace('"coveredCount":1', '"coveredCount":2'),
      ),
    ).toThrow();
  });
});
