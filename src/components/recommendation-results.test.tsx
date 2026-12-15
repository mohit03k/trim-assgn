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

  it("shows the caching/batch calculation and editable-hit-rate assumptions", () => {
    const html = renderToStaticMarkup(
      <RecommendationResults
        lines={[
          {
            ...createWorkload(),
            provider: "Anthropic",
            model: "claude-haiku-5-5",
            task: "Classification / extraction",
            requests: 100,
            inputTokens: 2000,
            outputTokens: 1000,
            repeatedPrefix: 50,
            batchShare: 100,
            cacheHitRate: 80,
          },
        ]}
      />,
    );
    expect(html).toContain("Where the savings come from");
    expect(html).toContain("After caching");
    expect(html).toContain("After batch");
    expect(html).toContain("Assumed cache hit rate");
    expect(html).toContain("Caching source");
    expect(html).toContain("Batch source");
    expect(html).toContain("Keep your current model");
  });

  it("labels extra list-price spend instead of presenting it as a model saving", () => {
    const html = renderToStaticMarkup(
      <RecommendationResults
        lines={[
          {
            ...createWorkload(),
            provider: "DeepSeek",
            model: "deepseek-flash",
            requests: 10000,
            inputTokens: 1000,
            outputTokens: 500,
            batchShare: 100,
          },
        ]}
      />,
    );
    expect(html).toContain("Adds $8.50");
    expect(html).toContain("$8.75");
    expect(html).toContain("extra list cost is shown");
  });
});

it("shows the routing split, both models, and illustrative commitment terms", () => {
  const html = renderToStaticMarkup(
    <RecommendationResults
      lines={[
        {
          ...createWorkload(),
          model: "gpt-6.3-astra",
          routingShare: 30,
          committedCapacity: true,
        },
      ]}
    />,
  );
  expect(html).toContain("3,000 easy requests");
  expect(html).toContain("7,000 retained");
  expect(html).toContain("Retained share");
  expect(html).toContain("Assumed Meterline 20% discount");
  expect(html).toContain("$102.24");
  expect(html).toContain("Routing split");
});
