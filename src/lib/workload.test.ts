import { describe, expect, it } from "vitest";
import {
  createWorkload,
  MAX_WORKLOADS,
  parseSavedWorkloads,
  summarize,
} from "./workload";

describe("workload drafts", () => {
  it("round-trips a valid draft without losing fields", () => {
    const line = {
      ...createWorkload(),
      name: "Support",
      model: "my-model",
      repeatedPrefix: 60,
      batchShare: 20,
    };
    expect(parseSavedWorkloads(JSON.stringify([line]))).toEqual([line]);
  });
  it("rejects malformed JSON and invalid storage shapes", () => {
    for (const value of ["broken", "null", "{}", "[]", '[{"id":"1"}]']) {
      expect(parseSavedWorkloads(value)).toBeNull();
    }
  });
  it("rejects invalid numbers, unsupported enums, and out-of-bounds shares", () => {
    for (const patch of [
      { requests: -1 },
      { requests: 1.5 },
      { inputTokens: "1000" },
      { outputTokens: 1e12 },
      { repeatedPrefix: 101 },
      { batchShare: -1 },
      { provider: "Unknown" },
      { task: "unknown" },
      { quality: "unknown" },
    ]) {
      expect(
        parseSavedWorkloads(
          JSON.stringify([{ ...createWorkload(), ...patch }]),
        ),
      ).toBeNull();
    }
  });
  it("rejects duplicate IDs and oversized lists", () => {
    const line = createWorkload();
    expect(parseSavedWorkloads(JSON.stringify([line, line]))).toBeNull();
    expect(
      parseSavedWorkloads(
        JSON.stringify(
          Array.from({ length: MAX_WORKLOADS + 1 }, createWorkload),
        ),
      ),
    ).toBeNull();
  });
  it("accepts zero traffic without inventing token usage", () => {
    expect(summarize([{ ...createWorkload(), requests: 0 }])).toEqual({
      requests: 0,
      input: 0,
      output: 0,
    });
  });
  it("adds monthly tokens across different workloads", () => {
    expect(
      summarize([
        {
          ...createWorkload(),
          requests: 100,
          inputTokens: 200,
          outputTokens: 50,
        },
        {
          ...createWorkload(),
          requests: 10,
          inputTokens: 1000,
          outputTokens: 100,
        },
      ]),
    ).toEqual({ requests: 110, input: 30000, output: 6000 });
  });
});
