import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createWorkload } from "../lib/workload";
import { RecommendationResults } from "./recommendation-results";

describe("recommendation results", () => {
  it("shows savings, trade-offs, and source links for a complete comparison", () => {
    const html = renderToStaticMarkup(
      <RecommendationResults
        lines={[{ ...createWorkload(), model: "gpt-6.3-astra" }]}
      />,
    );
    expect(html).toContain("$2,088.00");
    expect(html).toContain("$174.00");
    expect(html).toContain("Tier source");
    expect(html).toContain("Requires a provider change.");
    expect(html).not.toContain("coming next");
  });

  it("hides combined metrics when any workload is unpriced", () => {
    const html = renderToStaticMarkup(
      <RecommendationResults
        lines={[
          { ...createWorkload(), model: "gpt-6.3-astra" },
          { ...createWorkload(), model: "unknown" },
        ]}
      />,
    );
    expect(html).toContain("1 of 2 workloads");
    expect(html).toContain("Comparison unavailable");
    expect(html).not.toContain("Potential savings / year");
  });

  it("does not describe a quality gap as an already-efficient setup", () => {
    const html = renderToStaticMarkup(
      <RecommendationResults
        lines={[
          {
            ...createWorkload(),
            provider: "Mistral",
            model: "ministral-3b-2512",
            quality: "Must stay frontier",
          },
        ]}
      />,
    );
    expect(html).toContain("Quality requirement needs review");
    expect(html).not.toContain("already economical");
    expect(html).not.toContain("Potential savings / year");
  });
});
