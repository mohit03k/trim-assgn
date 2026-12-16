import { describe, expect, it, vi } from "vitest";
import { reportLine } from "../../test/report-fixture";
import { reportEmailRequestSchema } from "../report-email";
import { createReportSnapshot } from "./report-snapshot";
import {
  makeReportEmail,
  reportEmailConfig,
  sendReportEmail,
} from "./report-email";
const env = {
  NODE_ENV: "production" as const,
  RESEND_API_KEY: "server-key",
  RESEND_FROM_EMAIL: "reports@example.com",
  APP_URL: "https://trim.example.com",
};
const payload = () =>
  makeReportEmail(
    createReportSnapshot([reportLine()])!,
    "reader@example.com",
    reportEmailConfig(env),
  );
const deliveryId = "34f040e1-88de-4bd1-b578-69188603568a";

describe("report email validation and provider", () => {
  it("normalizes addresses, preserves optional company, and rejects invalid or injected fields", () => {
    expect(
      reportEmailRequestSchema.parse({ email: " Reader@Example.com " }),
    ).toEqual({ email: "reader@example.com", company: "", website: "" });
    expect(
      reportEmailRequestSchema.parse({
        email: "reader@example.com",
        company: " Acme ",
      }).company,
    ).toBe("Acme");
    for (const input of [
      { email: "not-an-email" },
      { email: "reader@example.com\r\nBcc: other@example.com" },
      { email: "reader@example.com", company: "x".repeat(121) },
      { email: "reader@example.com", to: "other@example.com" },
    ])
      expect(reportEmailRequestSchema.safeParse(input).success).toBe(false);
  });
  it("requires server credentials, a valid sender, and a safe canonical app URL", () => {
    expect(reportEmailConfig(env).origin).toBe("https://trim.example.com");
    for (const patch of [
      { RESEND_API_KEY: "" },
      { RESEND_FROM_EMAIL: "bad" },
      { APP_URL: "http://trim.example.com" },
      { APP_URL: "https://user:secret@trim.example.com" },
      { APP_URL: "https://trim.example.com/?redirect=evil" },
    ])
      expect(() => reportEmailConfig({ ...env, ...patch })).toThrow();
    expect(
      reportEmailConfig({
        ...env,
        NODE_ENV: "development",
        APP_URL: "http://localhost:3000",
      }).origin,
    ).toBe("http://localhost:3000");
  });
  it("uses frozen totals and the canonical report link without private workload names", () => {
    const email = payload();
    const json = JSON.stringify(email);
    expect(email.text).toContain("$174.00/month");
    expect(email.text).toContain("https://trim.example.com/report/");
    expect(email.html).toContain("Open saved report");
    expect(json).not.toContain("Acme");
    expect(json).not.toContain("founder@example.com");
    expect(json).not.toContain("server-key");
    expect(email.to).toEqual(["reader@example.com"]);
  });
  it("uses a stable Resend idempotency key and validates acceptance", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json({ id: deliveryId }));
    expect(
      await sendReportEmail(payload(), deliveryId, "server-key", fetcher),
    ).toBe(deliveryId);
    const [url, options] = fetcher.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(options?.headers).toMatchObject({
      Authorization: "Bearer server-key",
      "Idempotency-Key": `trim-report/${deliveryId}`,
    });
    expect(options?.signal).toBeInstanceOf(AbortSignal);
    expect(JSON.stringify(options?.body)).not.toContain("server-key");
  });
  it("returns safe failures for rejection, malformed responses, and timeouts", async () => {
    for (const response of [
      new Response("private provider error", { status: 403 }),
      Response.json({ id: "not-a-valid-id" }),
      new Response("bad JSON"),
    ]) {
      await expect(
        sendReportEmail(
          payload(),
          deliveryId,
          "key",
          vi.fn<typeof fetch>().mockResolvedValue(response),
        ),
      ).rejects.toThrow("Email delivery could not be confirmed.");
    }
    await expect(
      sendReportEmail(
        payload(),
        deliveryId,
        "key",
        vi
          .fn<typeof fetch>()
          .mockRejectedValue(new DOMException("timeout", "TimeoutError")),
      ),
    ).rejects.toThrow("Email delivery could not be confirmed.");
  });
  it("classifies provider failures without exposing the original response", async () => {
    for (const [status, name, message, reason] of [
      [
        403,
        "validation_error",
        "You can only send testing emails to your own email address (private@example.com).",
        "test-recipient",
      ],
      [
        403,
        "validation_error",
        "The private.example domain is not verified.",
        "sender-domain",
      ],
      [401, "validation_error", "API key is invalid", "authentication"],
      [403, "restricted_api_key", "API key is not active", "authentication"],
      [
        429,
        "daily_quota_exceeded",
        "Daily sending quota exceeded",
        "provider-limit",
      ],
      [
        409,
        "concurrent_idempotent_requests",
        "Request in progress",
        "in-progress",
      ],
      [409, "invalid_idempotent_request", "Body changed", "conflict"],
    ] as const) {
      await expect(
        sendReportEmail(
          payload(),
          deliveryId,
          "key",
          vi
            .fn<typeof fetch>()
            .mockResolvedValue(Response.json({ name, message }, { status })),
        ),
      ).rejects.toMatchObject({
        reason,
        message: "Email delivery could not be confirmed.",
      });
    }
    await expect(
      sendReportEmail(
        payload(),
        deliveryId,
        "key",
        vi
          .fn<typeof fetch>()
          .mockRejectedValue(
            new DOMException("private timeout", "TimeoutError"),
          ),
      ),
    ).rejects.toMatchObject({ reason: "timeout" });
    await expect(
      sendReportEmail(
        payload(),
        deliveryId,
        "key",
        vi
          .fn<typeof fetch>()
          .mockRejectedValue(new TypeError("private connection details")),
      ),
    ).rejects.toMatchObject({ reason: "network" });
  });
});
