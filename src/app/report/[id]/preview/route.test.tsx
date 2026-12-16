import { afterEach, describe, expect, it, vi } from "vitest";
import { reportLine } from "@/test/report-fixture";
import { createReportSnapshot } from "@/lib/server/report-snapshot";
import { getSavedReport } from "@/lib/server/report-store";
import { reportPreviewData } from "@/lib/report-preview";
import * as recommendations from "@/lib/recommendations";
import { GET } from "./route";
vi.mock("@/lib/server/report-store", () => ({ getSavedReport: vi.fn() }));
afterEach(() => {
  vi.restoreAllMocks();
  vi.resetAllMocks();
});
const request = (id: string) =>
  GET(new Request(`http://localhost:3000/report/${id}/preview`), {
    params: Promise.resolve({ id }),
  });

describe("report preview PNG", () => {
  it("renders a real 1200×630 PNG from saved totals without recomputing recommendations", async () => {
    const snapshot = createReportSnapshot([reportLine()])!;
    vi.mocked(getSavedReport).mockResolvedValue(snapshot);
    vi.spyOn(recommendations, "recommendWorkloads").mockImplementation(() => {
      throw new Error("Must use frozen costs");
    });
    const response = await request(snapshot.id);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    const png = Buffer.from(await response.arrayBuffer());
    expect(png.subarray(0, 8)).toEqual(
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    );
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(630);
    expect(response.headers.get("cache-control")).toBe("public, max-age=3600");
  });
  it("uses only public summary fields and handles zero/sub-cent savings honestly", () => {
    const snapshot = createReportSnapshot([reportLine()])!;
    const data = reportPreviewData(snapshot);
    expect(data.monthly).toBe("$174.00");
    expect(data.current).toBe("$180.00");
    expect(data.optimized).toBe("$6.00");
    expect(JSON.stringify(data)).not.toContain("Acme");
    expect(JSON.stringify(data)).not.toContain("founder@example.com");
    snapshot.report.monthlySavings = 0n;
    expect(reportPreviewData(snapshot)).toMatchObject({
      monthly: "$0.00",
      hasSavings: false,
    });
    snapshot.report.monthlySavings = 1n;
    expect(reportPreviewData(snapshot)).toMatchObject({
      monthly: "<$0.01",
      hasSavings: true,
    });
  });
  it("renders large values without relying on external fonts or images", async () => {
    const snapshot = createReportSnapshot([
      {
        ...reportLine(),
        requests: 1e9,
        inputTokens: 900000,
        outputTokens: 8192,
      },
    ])!;
    vi.mocked(getSavedReport).mockResolvedValue(snapshot);
    const response = await request(snapshot.id);
    const png = Buffer.from(await response.arrayBuffer());
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.length).toBeGreaterThan(1000);
  });
  it("returns 404 for missing reports and a private retryable error for store failures", async () => {
    vi.mocked(getSavedReport).mockResolvedValueOnce(null);
    expect((await request("a".repeat(32))).status).toBe(404);
    vi.mocked(getSavedReport).mockRejectedValueOnce(
      new Error("private DB credentials"),
    );
    const response = await request("b".repeat(32));
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("credentials");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});
