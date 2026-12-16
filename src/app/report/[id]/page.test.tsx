import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { reportLine } from "@/test/report-fixture";
import { createReportSnapshot } from "@/lib/server/report-snapshot";
import { getSavedReport } from "@/lib/server/report-store";
import * as recommendations from "@/lib/recommendations";
import * as pricing from "@/lib/optimization-pricing";
import ReportPage, { generateMetadata } from "./page";
vi.mock("@/lib/server/report-store", () => ({ getSavedReport: vi.fn() }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe("public saved report page", () => {
  it("renders the frozen comparison without calling today's recommendation or pricing engines", async () => {
    const snapshot = createReportSnapshot([reportLine()])!;
    vi.mocked(getSavedReport).mockResolvedValue(snapshot);
    vi.spyOn(recommendations, "recommendWorkloads").mockImplementation(() => {
      throw new Error("Do not recompute a saved report");
    });
    vi.spyOn(pricing, "optimizationPolicyFor").mockImplementation(() => {
      throw new Error("Do not load current discount rates");
    });
    const html = renderToStaticMarkup(
      await ReportPage({ params: Promise.resolve({ id: snapshot.id }) }),
    );
    expect(html).toContain("$174.00");
    expect(html).toContain("$2,088.00");
    expect(html).not.toContain("Acme");
    expect(html).not.toContain("founder@example.com");
    expect(html).toContain("Workload 1");
    expect(html).toContain("Check your own savings");
  });
  it("uses saved policy rates and source dates, including both legs of a routed plan", async () => {
    const snapshot = createReportSnapshot([
      { ...reportLine(), routingShare: 30 },
    ])!;
    snapshot.context.optimizationsCheckedAt = "2026-12-01";
    snapshot.context.policies["OpenAI:gpt-6.3-astra"].cache!.rates.read = 9.99;
    vi.mocked(getSavedReport).mockResolvedValue(snapshot);
    const html = renderToStaticMarkup(
      await ReportPage({ params: Promise.resolve({ id: snapshot.id }) }),
    );
    expect(html).toContain("2026-12-01");
    expect(html).toContain("$9.99");
    expect(html).toContain("Retained share");
    expect(html).toContain("Routed share");
  });
  it("generates share metadata from saved totals without personal text", async () => {
    const snapshot = createReportSnapshot([reportLine()])!;
    vi.mocked(getSavedReport).mockResolvedValue(snapshot);
    vi.stubEnv("APP_URL", "https://trim.example.com");
    const metadata = await generateMetadata({
      params: Promise.resolve({ id: snapshot.id }),
    });
    expect(metadata.title).toContain("$174.00");
    expect(JSON.stringify(metadata)).not.toContain("founder@example.com");
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.openGraph).toHaveProperty("type", "website");
    const image = {
      url: `https://trim.example.com/report/${snapshot.id}/preview`,
      width: 1200,
      height: 630,
      type: "image/png",
      alt: expect.stringContaining("$174.00"),
    };
    expect(metadata.openGraph).toHaveProperty("images", [image]);
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      images: [image],
    });
    expect(metadata.alternates?.canonical).toBe(
      `https://trim.example.com/report/${snapshot.id}`,
    );
  });
  it("returns not-found for a missing link instead of inventing a comparison", async () => {
    vi.mocked(getSavedReport).mockResolvedValue(null);
    await expect(
      ReportPage({ params: Promise.resolve({ id: "a".repeat(32) }) }),
    ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    await expect(
      generateMetadata({ params: Promise.resolve({ id: "a".repeat(32) }) }),
    ).rejects.toThrow();
  });
});
