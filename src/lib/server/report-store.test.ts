import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { reportLine } from "../../test/report-fixture";
import { createReportSnapshot } from "./report-snapshot";
import {
  createReportStore,
  tursoExecutor,
  type ReportStore,
} from "./report-store";
const open: ReportStore[] = [];
const folders: string[] = [];
const memory = async () => {
  const store = await createReportStore({
    NODE_ENV: "test",
    REPORT_DATABASE_PATH: ":memory:",
  });
  open.push(store);
  return store;
};
afterEach(() => {
  for (const store of open.splice(0)) store.close();
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true });
});

describe("report database", () => {
  it("persists a report across fresh database connections and keeps it immutable", async () => {
    const folder = mkdtempSync(join(tmpdir(), "trim-report-"));
    folders.push(folder);
    const env = {
      NODE_ENV: "test" as const,
      REPORT_DATABASE_PATH: join(folder, "reports.sqlite"),
    };
    const snapshot = createReportSnapshot([reportLine()])!;
    const first = await createReportStore(env);
    await first.save(snapshot);
    first.close();
    const second = await createReportStore(env);
    open.push(second);
    expect(await second.get(snapshot.id)).toEqual(snapshot);
    await expect(second.save(snapshot)).rejects.toThrow();
    expect(await second.get(snapshot.id)).toEqual(snapshot);
  });
  it("returns missing reports safely and rejects path/SQL-like IDs", async () => {
    const store = await memory();
    expect(await store.get("a".repeat(32))).toBeNull();
    expect(await store.get("../../secret")).toBeNull();
    expect(await store.get("' OR 1=1 --")).toBeNull();
  });
  it("atomically limits concurrent save attempts per IP and resets each window", async () => {
    const store = await memory();
    const now = Date.parse("2026-12-16T12:00:00Z");
    const results = await Promise.all(
      Array.from({ length: 12 }, () => store.admit("192.0.2.1", now)),
    );
    expect(results.filter(Boolean)).toHaveLength(5);
    expect(await store.admit("192.0.2.2", now)).toBe(true);
    expect(await store.admit("192.0.2.1", now + 600_000)).toBe(true);
  });
  it("does not use ephemeral SQLite storage in production or accept partial Turso setup", async () => {
    await expect(
      createReportStore({ NODE_ENV: "production" }),
    ).rejects.toThrow();
    await expect(
      createReportStore({
        NODE_ENV: "test",
        TURSO_DATABASE_URL: "libsql://example.turso.io",
      }),
    ).rejects.toThrow();
  });
  it("binds remote SQL arguments and explicitly closes the Turso connection", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        results: [
          {
            type: "ok",
            response: {
              type: "execute",
              result: {
                cols: [{ name: "snapshot" }],
                rows: [[{ type: "text", value: "saved JSON" }]],
              },
            },
          },
          { type: "ok", response: { type: "close" } },
        ],
      }),
    );
    const rows = await tursoExecutor(
      "libsql://example.turso.io",
      "secret",
      fetcher,
    )("SELECT snapshot FROM reports WHERE id = ?", ["bound-id"]);
    expect(rows).toEqual([{ snapshot: "saved JSON" }]);
    const [url, options] = fetcher.mock.calls[0];
    expect(url).toBe("https://example.turso.io/v2/pipeline");
    const body = JSON.parse(String(options?.body));
    expect(body.requests[0].stmt.sql).not.toContain("bound-id");
    expect(body.requests[0].stmt.args[0]).toEqual({
      type: "text",
      value: "bound-id",
    });
    expect(body.requests[1]).toEqual({ type: "close" });
  });
  it("rejects remote SQL errors rather than treating them as empty results", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        results: [
          { type: "error", error: { message: "private database detail" } },
        ],
      }),
    );
    await expect(
      tursoExecutor("https://example.turso.io", "secret", fetcher)("SELECT 1"),
    ).rejects.toThrow();
    expect(() => tursoExecutor("http://example.turso.io", "secret")).toThrow();
  });
});

it("stores contacts separately, keeps retries stable, and persists accepted state", async () => {
  const folder = mkdtempSync(join(tmpdir(), "trim-leads-"));
  folders.push(folder);
  const env = {
    NODE_ENV: "test" as const,
    REPORT_DATABASE_PATH: join(folder, "reports.sqlite"),
  };
  const store = await createReportStore(env);
  const snapshot = createReportSnapshot([reportLine()])!;
  await store.save(snapshot);
  const { makeReportEmail, reportEmailConfig } = await import("./report-email");
  const config = reportEmailConfig({
    NODE_ENV: "test",
    RESEND_API_KEY: "test-key",
    RESEND_FROM_EMAIL: "reports@example.com",
    APP_URL: "https://trim.example.com",
  });
  const payload = makeReportEmail(
    snapshot,
    "private-contact@example.com",
    config,
  );
  const first = await store.prepareEmail(
    snapshot.id,
    "private-contact@example.com",
    "Private Company",
    payload,
  );
  expect(first.status).toBe("pending");
  const retry = await store.prepareEmail(
    snapshot.id,
    "private-contact@example.com",
    "Private Company",
    { ...payload, from: "Different <changed@example.com>" },
  );
  expect(retry).toEqual(first);
  await store.markEmailAccepted(first.id, "provider-receipt");
  store.close();
  const reopened = await createReportStore(env);
  open.push(reopened);
  const persisted = await reopened.prepareEmail(
    snapshot.id,
    "private-contact@example.com",
    "Private Company",
    payload,
  );
  expect(persisted.id).toBe(first.id);
  expect(persisted.status).toBe("accepted");
  const publicReport = await reopened.get(snapshot.id);
  const publicJson = JSON.stringify(publicReport, (_, value) =>
    typeof value === "bigint" ? value.toString() : value,
  );
  expect(publicJson).not.toContain("private-contact@example.com");
  expect(publicJson).not.toContain("Private Company");
  const { DatabaseSync } = await import("node:sqlite");
  const inspect = new DatabaseSync(env.REPORT_DATABASE_PATH, {
    readOnly: true,
  });
  expect(
    inspect
      .prepare("SELECT email, company FROM report_leads WHERE id = ?")
      .get(first.id),
  ).toMatchObject({
    email: "private-contact@example.com",
    company: "Private Company",
  });
  inspect.close();
});

it("limits email IPs and recipients independently across reports", async () => {
  const store = await memory();
  const now = Date.parse("2026-12-16T12:00:00Z");
  for (let i = 0; i < 3; i++)
    expect(await store.admitEmail(`ip-${i}`, "one@example.com", now)).toBe(
      "allowed",
    );
  expect(await store.admitEmail("ip-new", "one@example.com", now)).toBe(
    "recipient-limit",
  );
  for (let i = 0; i < 5; i++)
    expect(
      await store.admitEmail("same-ip", `different-${i}@example.com`, now),
    ).toBe("allowed");
  expect(await store.admitEmail("same-ip", "another@example.com", now)).toBe(
    "ip-limit",
  );
  expect(
    await store.admitEmail("same-ip", "another@example.com", now + 600_000),
  ).toBe("allowed");
  expect(
    await store.admitEmail("fresh-ip", "one@example.com", now + 86_400_000),
  ).toBe("allowed");
});
