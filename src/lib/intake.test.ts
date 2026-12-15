import { describe, expect, it } from "vitest";
import {
  intakeJsonSchema,
  intakeLineSchema,
  intakeRequestSchema,
  intakeResultSchema,
  missingIntakeFields,
  reviewedIntakeToWorkloads,
} from "./intake";
import { extractedLine } from "../test/intake-fixture";
import { isWorkload } from "./workload";

describe("AI intake schema and review", () => {
  it("accepts multi-line extraction and retains inferred field markers", () => {
    const result = intakeResultSchema.parse({
      workloads: [
        extractedLine(),
        extractedLine({ model: null, requests: null }),
      ],
    });
    expect(result.workloads).toHaveLength(2);
    expect(result.workloads[0].inferredFields).toEqual(["task"]);
    expect(result.workloads[1].requests).toBeNull();
  });
  it("rejects malformed numbers, unsupported enums, extras, and missing keys", () => {
    for (const patch of [
      { requests: -1 },
      { requests: 1.2 },
      { requests: "50000" },
      { inputTokens: 1e8 },
      { provider: "unknown" },
      { task: "do anything" },
      { repeatedPrefix: 101 },
      { committedCapacity: "yes" },
      { totalCost: 12 },
    ])
      expect(
        intakeLineSchema.safeParse({ ...extractedLine(), ...patch }).success,
      ).toBe(false);
    const line: Record<string, unknown> = { ...extractedLine() };
    delete line.outputTokens;
    expect(intakeLineSchema.safeParse(line).success).toBe(false);
  });
  it("rejects bogus inferred field names, duplicates, and null inferred values", () => {
    for (const inferredFields of [["price"], ["task", "task"], ["batchShare"]])
      expect(
        intakeLineSchema.safeParse({ ...extractedLine(), inferredFields })
          .success,
      ).toBe(false);
  });
  it("rejects empty or oversized responses and overlong notes", () => {
    for (const workloads of [
      [],
      Array.from({ length: 6 }, () => extractedLine()),
    ])
      expect(intakeResultSchema.safeParse({ workloads }).success).toBe(false);
    expect(
      intakeLineSchema.safeParse(extractedLine({ notes: "x".repeat(601) }))
        .success,
    ).toBe(false);
    expect(
      intakeResultSchema.safeParse({
        workloads: [extractedLine()],
        savings: 100,
      }).success,
    ).toBe(false);
  });
  it("blocks conversion until missing usage and quality fields are supplied", () => {
    const line = extractedLine({ requests: null, quality: null });
    expect(missingIntakeFields(line)).toEqual(["requests", "quality"]);
    expect(reviewedIntakeToWorkloads({ workloads: [line] })).toBeNull();
    expect(
      reviewedIntakeToWorkloads({
        workloads: [extractedLine({ requests: 0 })],
      })?.[0].requests,
    ).toBe(0);
  });
  it("applies only reviewed values with conservative discount defaults and fresh IDs", () => {
    const input = { workloads: [extractedLine(), extractedLine()] };
    const before = structuredClone(input);
    const lines = reviewedIntakeToWorkloads(input)!;
    expect(lines.every(isWorkload)).toBe(true);
    expect(lines[0]).toMatchObject({
      requests: 50000,
      inputTokens: 2000,
      cacheHitRate: 80,
      repeatedPrefix: 0,
      batchShare: 0,
      routingShare: 0,
      committedCapacity: false,
    });
    expect(lines[0].id).not.toBe(lines[1].id);
    expect(lines[0]).not.toHaveProperty("inferredFields");
    expect(input).toEqual(before);
  });
  it("generates a strict JSON schema with required nullable fields", () => {
    expect(intakeJsonSchema.additionalProperties).toBe(false);
    const text = JSON.stringify(intakeJsonSchema);
    expect(text).toContain('"null"');
    expect(text).toContain('"inferredFields"');
    expect(text).toContain('"additionalProperties":false');
  });
  it("bounds input and rejects unrecognized request fields", () => {
    expect(
      intakeRequestSchema.safeParse({
        description: "  50,000 support chats on Astra monthly.  ",
      }).success,
    ).toBe(true);
    for (const value of [
      { description: "short" },
      { description: "x".repeat(4001) },
      { description: "x".repeat(30), model: "untrusted" },
    ])
      expect(intakeRequestSchema.safeParse(value).success).toBe(false);
  });
});
