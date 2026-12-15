import { describe, expect, it, vi } from "vitest";
import { createDevelopmentGuard, reserveIntakeAttempt } from "./intake-guard";

describe("intake admission limits", () => {
  it("limits each IP independently and resets its window", () => {
    const guard = createDevelopmentGuard();
    const now = Date.parse("2026-12-15T12:00:00Z");
    for (let i = 0; i < 5; i++)
      expect(guard("key", "ip-a", now)).toBe("allowed");
    expect(guard("key", "ip-a", now)).toBe("rate-limit");
    expect(guard("key", "ip-b", now)).toBe("allowed");
    expect(guard("key", "ip-a", now + 600_000)).toBe("allowed");
  });
  it("reserves conservatively before a call, caps the key across IPs, and resets at UTC midnight", () => {
    const guard = createDevelopmentGuard();
    const now = Date.parse("2026-12-15T12:00:00Z");
    for (let i = 0; i < 38; i++)
      expect(guard("key", `ip-${i}`, now)).toBe("allowed");
    expect(guard("key", "another-ip", now)).toBe("daily-cap");
    expect(guard("other-key", "another-ip", now)).toBe("allowed");
    expect(guard("key", "another-ip", now + 86400_000)).toBe("allowed");
  });
  it("fails closed in production without a shared store or with partial configuration", async () => {
    const fetcher = vi.fn<typeof fetch>();
    await expect(
      reserveIntakeAttempt("key", "ip", { NODE_ENV: "production" }, fetcher),
    ).rejects.toThrow();
    await expect(
      reserveIntakeAttempt(
        "key",
        "ip",
        {
          NODE_ENV: "development",
          UPSTASH_REDIS_REST_URL: "https://test.upstash.io",
        },
        fetcher,
      ),
    ).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("uses one atomic Redis command with hashed identifiers and fails on store errors", async () => {
    const env = {
      NODE_ENV: "production" as const,
      UPSTASH_REDIS_REST_URL: "https://test.upstash.io",
      UPSTASH_REDIS_REST_TOKEN: "redis-secret",
    };
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json({ result: "allowed" }));
    expect(
      await reserveIntakeAttempt("groq-secret", "192.0.2.1", env, fetcher),
    ).toBe("allowed");
    const body = String(fetcher.mock.calls[0][1]?.body);
    expect(JSON.parse(body)[0]).toBe("EVAL");
    expect(body).not.toContain("groq-secret");
    expect(body).not.toContain("192.0.2.1");
    fetcher.mockResolvedValueOnce(Response.json({ error: "unavailable" }));
    await expect(
      reserveIntakeAttempt("key", "ip", env, fetcher),
    ).rejects.toThrow();
  });
});
