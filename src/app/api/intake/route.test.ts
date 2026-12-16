import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { extractedLine } from "@/test/intake-fixture";
import { reserveIntakeAttempt } from "@/lib/server/intake-guard";
import {
  extractIntake,
  IntakeProviderError,
} from "@/lib/server/intake-provider";
import { POST } from "./route";

vi.mock("@/lib/server/intake-guard", () => ({ reserveIntakeAttempt: vi.fn() }));
vi.mock("@/lib/server/intake-provider", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/server/intake-provider")>()),
  extractIntake: vi.fn(),
}));
const request = (
  body: unknown = { description: "50,000 support chats a month on Astra." },
  headers: Record<string, string> = {},
) =>
  new Request("http://localhost:3000/api/intake", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  vi.stubEnv("GROQ_API_KEY", "test-server-key");
  vi.stubEnv("GROQ_MODEL", "qwen/qwen3.8-27b");
  vi.stubEnv("AI_INTAKE_ENABLED", "true");
  vi.stubEnv("INTAKE_TRUSTED_IP_HEADER", "");
  vi.mocked(reserveIntakeAttempt).mockResolvedValue("allowed");
  vi.mocked(extractIntake).mockResolvedValue({ workloads: [extractedLine()] });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("POST /api/intake", () => {
  it("returns extraction with no costs, no-store caching, and no credentials", async () => {
    const response = await POST(request());
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body.workloads[0].requests).toBe(50000);
    expect(JSON.stringify(body)).not.toContain("test-server-key");
    expect(body).not.toHaveProperty("savings");
    expect(reserveIntakeAttempt).toHaveBeenCalledBefore(
      vi.mocked(extractIntake),
    );
  });
  it("accepts a localhost browser when Next uses 0.0.0.0 internally", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const response = await POST(
      new Request("http://0.0.0.0:3000/api/intake", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
          "sec-fetch-site": "same-origin",
        },
        body: JSON.stringify({
          description: "50,000 support chats a month on Astra.",
        }),
      }),
    );
    expect(response.status).toBe(200);
    expect(extractIntake).toHaveBeenCalled();
  });
  it("keeps manual entry available when the key is missing or AI is disabled", async () => {
    vi.stubEnv("GROQ_API_KEY", "");
    let response = await POST(request());
    expect(response.status).toBe(503);
    expect((await response.json()).error).toContain("manually");
    vi.stubEnv("GROQ_API_KEY", "test-server-key");
    vi.stubEnv("AI_INTAKE_ENABLED", "false");
    response = await POST(request());
    expect(response.status).toBe(503);
    expect(extractIntake).not.toHaveBeenCalled();
  });
  it("rejects invalid input, huge streamed bodies, and cross-site submissions before spending", async () => {
    for (const input of [
      request({ description: "short" }),
      request({ description: "x".repeat(4001) }),
      request({ description: "x".repeat(25000) }),
      request(undefined, { origin: "https://untrusted.test" }),
      request(undefined, { "sec-fetch-site": "cross-site" }),
      request(undefined, { "Content-Type": "text/plain" }),
    ]) {
      expect((await POST(input)).status).toBeGreaterThanOrEqual(400);
    }
    expect(reserveIntakeAttempt).not.toHaveBeenCalled();
    expect(extractIntake).not.toHaveBeenCalled();
  });
  it("returns a retry hint for rate or daily limits without calling the provider", async () => {
    for (const result of ["rate-limit", "daily-cap"] as const) {
      vi.mocked(reserveIntakeAttempt).mockResolvedValueOnce(result);
      const response = await POST(request());
      expect(response.status).toBe(429);
      expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
      expect((await response.json()).error).toContain("manually");
    }
    expect(extractIntake).not.toHaveBeenCalled();
  });
  it("fails closed if admission storage is unavailable", async () => {
    vi.mocked(reserveIntakeAttempt).mockRejectedValueOnce(
      new Error("private Redis failure"),
    );
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect(JSON.stringify(await response.json())).not.toContain(
      "private Redis",
    );
    expect(extractIntake).not.toHaveBeenCalled();
  });
  it("handles timeout and invalid output without returning provider details", async () => {
    for (const [kind, status] of [
      ["timeout", 504],
      ["invalid", 502],
      ["unavailable", 503],
    ] as const) {
      vi.mocked(extractIntake).mockRejectedValueOnce(
        new IntakeProviderError(kind),
      );
      const response = await POST(request());
      expect(response.status).toBe(status);
      expect((await response.json()).error).toContain("draft has not changed");
    }
  });
  it("uses only the configured proxy IP header, otherwise a shared bucket", async () => {
    await POST(request(undefined, { "x-forwarded-for": "192.0.2.1" }));
    expect(reserveIntakeAttempt).toHaveBeenLastCalledWith(
      "test-server-key",
      "shared",
    );
    vi.stubEnv("INTAKE_TRUSTED_IP_HEADER", "x-real-ip");
    await POST(request(undefined, { "x-real-ip": "192.0.2.1" }));
    expect(reserveIntakeAttempt).toHaveBeenLastCalledWith(
      "test-server-key",
      "192.0.2.1",
    );
  });
});
