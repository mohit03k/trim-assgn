import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createWorkload } from "@/lib/workload";
import { SaveReport } from "./save-report";

describe("report sharing availability", () => {
  it("keeps sharing visible and explains the reported Luna/Chat quality gap", () => {
    const html = renderToStaticMarkup(
      <SaveReport
        lines={[
          {
            ...createWorkload(),
            name: "Support Charts",
            model: "gpt-6-luna",
            requests: 10000,
            inputTokens: 2000,
            outputTokens: 200,
            task: "Chat",
            quality: "Good enough is fine",
          },
        ]}
      />,
    );
    expect(html).toContain('id="save-report"');
    expect(html).toContain("Save &amp; get a public link");
    expect(html).toContain("below your selected quality tier");
    expect(html).toContain('aria-describedby="share-requirements"');
    expect(html).toContain('disabled=""');
  });
  it("explains missing prices rather than silently removing the share control", () => {
    const html = renderToStaticMarkup(
      <SaveReport lines={[{ ...createWorkload(), model: "unknown" }]} />,
    );
    expect(html).toContain("complete comparison for every workload");
    expect(html).toContain('disabled=""');
  });
  it("allows saving a complete comparison", () => {
    const html = renderToStaticMarkup(
      <SaveReport lines={[{ ...createWorkload(), model: "gpt-6.3-astra" }]} />,
    );
    expect(html).toContain("Save &amp; get a public link");
    expect(html).not.toContain('disabled=""');
    expect(html).not.toContain("Sharing is paused");
  });
});
