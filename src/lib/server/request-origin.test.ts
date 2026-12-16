import { describe, expect, it } from "vitest";
import { isCalculatorRequest } from "./request-origin";
const request = (target: string, origin?: string, site?: string) =>
  new Request(target, {
    headers: {
      ...(origin ? { origin } : {}),
      ...(site ? { "sec-fetch-site": site } : {}),
    },
  });

describe("calculator origin checks", () => {
  it("accepts a normal same-origin browser request", () => {
    expect(
      isCalculatorRequest(
        request(
          "http://localhost:3000/api/intake",
          "http://localhost:3000",
          "same-origin",
        ),
      ),
    ).toBe(true);
  });
  it("accepts localhost when Next uses the wildcard bind address in development", () => {
    expect(
      isCalculatorRequest(
        request(
          "http://0.0.0.0:3000/api/intake",
          "http://localhost:3000",
          "same-origin",
        ),
        { NODE_ENV: "development" },
      ),
    ).toBe(true);
    expect(
      isCalculatorRequest(
        request("http://[::]:3000/api/reports", "http://[::1]:3000"),
        { NODE_ENV: "development" },
      ),
    ).toBe(true);
  });
  it("accepts loopback aliases only on the same scheme and port", () => {
    const env = { NODE_ENV: "development" as const };
    expect(
      isCalculatorRequest(
        request("http://0.0.0.0:3000/api/intake", "http://127.0.0.1:3000"),
        env,
      ),
    ).toBe(true);
    expect(
      isCalculatorRequest(
        request("http://0.0.0.0:3000/api/intake", "http://localhost:4000"),
        env,
      ),
    ).toBe(false);
    expect(
      isCalculatorRequest(
        request("http://0.0.0.0:3000/api/intake", "https://localhost:3000"),
        env,
      ),
    ).toBe(false);
  });
  it("does not allow the loopback exception in production", () => {
    expect(
      isCalculatorRequest(
        request("http://0.0.0.0:3000/api/intake", "http://localhost:3000"),
        { NODE_ENV: "production" },
      ),
    ).toBe(false);
  });
  it("accepts the configured public origin behind a proxy", () => {
    expect(
      isCalculatorRequest(
        request("http://internal:3000/api/reports", "https://trim.example.com"),
        { NODE_ENV: "production", APP_URL: "https://trim.example.com" },
      ),
    ).toBe(true);
  });
  it("rejects foreign origins, including those spoofing forwarding headers", () => {
    const req = request(
      "http://0.0.0.0:3000/api/intake",
      "https://foreign.example",
    );
    req.headers.set("x-forwarded-host", "foreign.example");
    expect(
      isCalculatorRequest(req, {
        NODE_ENV: "development",
        APP_URL: "http://localhost:3000",
      }),
    ).toBe(false);
  });
  it("rejects explicitly cross-site requests even when origins otherwise match", () => {
    expect(
      isCalculatorRequest(
        request(
          "http://localhost:3000/api/intake",
          "http://localhost:3000",
          "cross-site",
        ),
      ),
    ).toBe(false);
  });
  it("rejects malformed origins and invalid public URL configuration", () => {
    for (const origin of ["null", "bad", "http://localhost:3000/path"])
      expect(
        isCalculatorRequest(
          request("http://localhost:3000/api/intake", origin),
        ),
      ).toBe(false);
    expect(
      isCalculatorRequest(
        request("http://internal:3000/api/intake", "https://foreign.example"),
        { NODE_ENV: "production", APP_URL: "bad" },
      ),
    ).toBe(false);
  });
  it("permits clients without an Origin unless explicitly cross-site", () => {
    expect(
      isCalculatorRequest(request("http://localhost:3000/api/intake")),
    ).toBe(true);
    expect(
      isCalculatorRequest(
        request("http://localhost:3000/api/intake", undefined, "cross-site"),
      ),
    ).toBe(false);
  });
});
