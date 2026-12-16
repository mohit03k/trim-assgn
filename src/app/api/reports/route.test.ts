import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { reportLine } from "@/test/report-fixture";
import { getReportStore } from "@/lib/server/report-store";
import { POST } from "./route";
vi.mock("@/lib/server/report-store", () => ({ getReportStore: vi.fn() }));
const database = {
  admitEmail: vi.fn(),
  prepareEmail: vi.fn(),
  markEmailAccepted: vi.fn(),
  save: vi.fn(),
  admit: vi.fn(),
  get: vi.fn(),
  close: vi.fn(),
};
const request = (body: unknown = { workloads: [reportLine()] }, headers = {}) =>
  new Request("http://localhost:3000/api/reports", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
beforeEach(() => {
  vi.stubEnv("INTAKE_TRUSTED_IP_HEADER", "");
  vi.mocked(getReportStore).mockResolvedValue(database);
  database.admit.mockResolvedValue(true);
  database.save.mockResolvedValue(undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("POST /api/reports", () => {
  it("returns a public path after saving server-calculated results without private names", async () => {
    const response = await POST(request());
    const body = await response.json();
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body.path).toBe(`/report/${body.id}`);
    const snapshot = database.save.mock.calls[0][0];
    expect(snapshot.lines[0].name).toBe("");
    expect(snapshot.report.monthlySavings).toBe(174_000_000_000n);
    expect(body).not.toHaveProperty("workloads");
  });
  it("rejects injected totals/contact fields, oversized bodies, and cross-origin requests", async () => {
    for (const input of [
      request({ workloads: [reportLine()], savings: 1 }),
      request({ workloads: [reportLine()], email: "private@example.com" }),
      request({ description: "x".repeat(65000) }),
      request(undefined, { origin: "https://elsewhere.test" }),
      request(undefined, { "Content-Type": "text/plain" }),
    ])
      expect((await POST(input)).status).toBeGreaterThanOrEqual(400);
    expect(database.save).not.toHaveBeenCalled();
  });
  it("refuses incomplete comparisons before storing anything", async () => {
    const response = await POST(
      request({ workloads: [{ ...reportLine(), model: "unknown" }] }),
    );
    expect(response.status).toBe(422);
    expect(database.save).not.toHaveBeenCalled();
  });
  it("rate limits saves with a retry hint", async () => {
    database.admit.mockResolvedValueOnce(false);
    const response = await POST(request());
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("600");
    expect(database.save).not.toHaveBeenCalled();
  });
  it("keeps failures private and returns a retryable message", async () => {
    database.save.mockRejectedValueOnce(
      new Error("private DB connection string"),
    );
    const response = await POST(request());
    const body = await response.json();
    expect(response.status).toBe(503);
    expect(body.error).toContain("local draft");
    expect(body.error).not.toContain("connection string");
  });
  it("uses only a configured trusted proxy header for save admission", async () => {
    await POST(request(undefined, { "x-forwarded-for": "192.0.2.1" }));
    expect(database.admit).toHaveBeenLastCalledWith("shared");
    vi.stubEnv("INTAKE_TRUSTED_IP_HEADER", "x-real-ip");
    await POST(request(undefined, { "x-real-ip": "192.0.2.1" }));
    expect(database.admit).toHaveBeenLastCalledWith("192.0.2.1");
  });
});
