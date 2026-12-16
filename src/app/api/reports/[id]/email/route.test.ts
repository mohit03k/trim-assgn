import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { reportLine } from "@/test/report-fixture";
import { createReportSnapshot } from "@/lib/server/report-snapshot";
import { getReportStore } from "@/lib/server/report-store";
import { sendReportEmail, ReportEmailError } from "@/lib/server/report-email";
import { POST } from "./route";
vi.mock("@/lib/server/report-store", () => ({ getReportStore: vi.fn() }));
vi.mock("@/lib/server/report-email", async (original) => ({
  ...(await original<typeof import("@/lib/server/report-email")>()),
  sendReportEmail: vi.fn(),
}));
const snapshot = createReportSnapshot([reportLine()])!;
const deliveryId = "34f040e1-88de-4bd1-b578-69188603568a";
const database = {
  save: vi.fn(),
  get: vi.fn(),
  admit: vi.fn(),
  close: vi.fn(),
  admitEmail: vi.fn(),
  prepareEmail: vi.fn(),
  markEmailAccepted: vi.fn(),
};
const request = (
  body: unknown = { email: "Reader@Example.com", company: "Private Co" },
  headers = {},
) =>
  new Request(`https://trim.example.com/api/reports/${snapshot.id}/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
const call = (req = request(), id = snapshot.id) =>
  POST(req, { params: Promise.resolve({ id }) });
beforeEach(() => {
  vi.stubEnv("RESEND_API_KEY", "private-key");
  vi.stubEnv("RESEND_FROM_EMAIL", "reports@example.com");
  vi.stubEnv("APP_URL", "https://trim.example.com");
  vi.stubEnv("INTAKE_TRUSTED_IP_HEADER", "");
  vi.mocked(getReportStore).mockResolvedValue(database);
  database.get.mockResolvedValue(snapshot);
  database.admitEmail.mockResolvedValue("allowed");
  database.prepareEmail.mockImplementation(async (_, __, ___, payload) => ({
    id: deliveryId,
    createdAt: new Date().toISOString(),
    status: "pending",
    payload,
  }));
  vi.mocked(sendReportEmail).mockResolvedValue(deliveryId);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("POST report email", () => {
  it("captures contact details privately and confirms provider acceptance without exposing them", async () => {
    const response = await call();
    expect(response.status).toBe(202);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ status: "queued" });
    expect(database.prepareEmail).toHaveBeenCalledWith(
      snapshot.id,
      "reader@example.com",
      "Private Co",
      expect.objectContaining({ to: ["reader@example.com"] }),
    );
    expect(database.markEmailAccepted).toHaveBeenCalledWith(
      deliveryId,
      deliveryId,
    );
  });
  it("does not send twice once acceptance is recorded", async () => {
    database.prepareEmail.mockResolvedValueOnce({
      id: deliveryId,
      createdAt: new Date().toISOString(),
      status: "accepted",
      payload: {},
    });
    expect((await call()).status).toBe(202);
    expect(sendReportEmail).not.toHaveBeenCalled();
  });
  it("rejects invalid input, huge bodies, bad IDs, and cross-site requests", async () => {
    for (const req of [
      request({ email: "bad" }),
      request({ email: "reader@example.com", company: "x".repeat(121) }),
      request({ email: "reader@example.com", from: "evil@example.com" }),
      request({ email: "x".repeat(5000) }),
      request(undefined, { origin: "https://elsewhere.test" }),
      request(undefined, { "Content-Type": "text/plain" }),
    ])
      expect((await call(req)).status).toBeGreaterThanOrEqual(400);
    expect((await call(request(), "bad-id")).status).toBe(404);
    expect(sendReportEmail).not.toHaveBeenCalled();
  });
  it("drops honeypot submissions without storing or sending", async () => {
    expect(
      (await call(request({ email: "reader@example.com", website: "spam" })))
        .status,
    ).toBe(202);
    expect(getReportStore).not.toHaveBeenCalled();
    expect(sendReportEmail).not.toHaveBeenCalled();
  });
  it("keeps the report usable when email setup is missing", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const response = await call();
    expect(response.status).toBe(503);
    expect((await response.json()).error).toContain(
      "saved report link still works",
    );
    expect(sendReportEmail).not.toHaveBeenCalled();
    expect(database.prepareEmail).not.toHaveBeenCalled();
  });
  it("refuses nonexistent reports and rate-limited requests", async () => {
    database.get.mockResolvedValueOnce(null);
    expect((await call()).status).toBe(404);
    for (const result of ["ip-limit", "recipient-limit"]) {
      database.admitEmail.mockResolvedValueOnce(result);
      const response = await call();
      expect(response.status).toBe(429);
      expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
    }
    expect(sendReportEmail).not.toHaveBeenCalled();
  });
  it("keeps pending delivery retryable after a provider failure and reuses stored payload", async () => {
    vi.mocked(sendReportEmail).mockRejectedValueOnce(
      new Error("private provider details"),
    );
    const failed = await call();
    expect(failed.status).toBe(503);
    expect((await failed.json()).error).not.toContain(
      "private provider details",
    );
    expect(database.markEmailAccepted).not.toHaveBeenCalled();
    const retry = await call();
    expect(retry.status).toBe(202);
    expect(vi.mocked(sendReportEmail).mock.calls[0][1]).toBe(
      vi.mocked(sendReportEmail).mock.calls[1][1],
    );
  });
  it("does not blindly resend after the provider's deduplication window", async () => {
    database.prepareEmail.mockResolvedValueOnce({
      id: deliveryId,
      createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      status: "pending",
      payload: {},
    });
    expect((await call()).status).toBe(409);
    expect(sendReportEmail).not.toHaveBeenCalled();
  });
  it("handles failure to record acceptance without exposing database details", async () => {
    database.markEmailAccepted.mockRejectedValueOnce(
      new Error("private DB details"),
    );
    const response = await call();
    expect(response.status).toBe(503);
    expect((await response.json()).error).not.toContain("private DB details");
  });
  it("shows actionable sanitized errors for test recipients, credentials, and connectivity", async () => {
    for (const [reason, status, text] of [
      ["test-recipient", 422, "API key's Resend account"],
      ["sender-domain", 503, "sender domain"],
      ["authentication", 503, "RESEND_API_KEY"],
      ["timeout", 504, "timeout"],
      ["network", 503, "connect to Resend"],
      ["provider-limit", 503, "quota"],
    ] as const) {
      vi.mocked(sendReportEmail).mockRejectedValueOnce(
        new ReportEmailError(reason),
      );
      const response = await call();
      const body = await response.json();
      expect(response.status).toBe(status);
      expect(body.error).toContain(text);
      expect(body.code).toBe(`email_${reason}`);
      expect(JSON.stringify(body)).not.toContain("private-key");
      expect(JSON.stringify(body)).not.toContain("reader@example.com");
    }
    expect(database.markEmailAccepted).not.toHaveBeenCalled();
  });
});
