import { describe, expect, it, vi } from "vitest";
import { extractedLine } from "../../test/intake-fixture";
import {
  DEFAULT_INTAKE_MODEL,
  extractIntake,
  INTAKE_RESERVATION_MICRODOLLARS,
  makeIntakePayload,
  readBoundedText,
} from "./intake-provider";

const payload = () =>
  makeIntakePayload("50,000 support chats per month on Astra.");
const answer = (content: string, finish_reason = "stop") =>
  Response.json({ choices: [{ finish_reason, message: { content } }] });

describe("Groq intake", () => {
  it("requests strict extraction without tools and keeps the description in a user message", () => {
    const request = payload();
    expect(request.model).toBe(DEFAULT_INTAKE_MODEL);
    expect(request.reasoning_effort).toBe("none");
    expect(request.response_format.json_schema.strict).toBe(true);
    expect(request.messages[1]).toEqual({
      role: "user",
      content: "50,000 support chats per month on Astra.",
    });
    expect(request).not.toHaveProperty("tools");
    expect(() => makeIntakePayload("text", "unreviewed-model")).toThrow();
    expect(
      makeIntakePayload("text", "openai/gpt-oss-20b").reasoning_effort,
    ).toBe("low");
    expect(INTAKE_RESERVATION_MICRODOLLARS).toBeGreaterThan(
      Math.ceil(131072 * 0.8 + request.max_completion_tokens * 4),
    );
  });
  it("returns only schema-validated fields from a successful completion", async () => {
    const result = { workloads: [extractedLine()] };
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(answer(JSON.stringify(result)));
    expect(await extractIntake(payload(), "server-secret", fetcher)).toEqual(
      result,
    );
    expect(fetcher.mock.calls[0][0]).toBe(
      "https://api.groq.com/openai/v1/chat/completions",
    );
    expect(fetcher.mock.calls[0][1]?.headers).toHaveProperty(
      "Authorization",
      "Bearer server-secret",
    );
  });
  it("rejects malformed JSON and schema-invalid model output", async () => {
    for (const content of [
      "not JSON",
      JSON.stringify({ workloads: [extractedLine({ requests: -1 })] }),
      JSON.stringify({ workloads: [{ requests: 123 }] }),
    ]) {
      await expect(
        extractIntake(
          payload(),
          "key",
          vi.fn<typeof fetch>().mockResolvedValue(answer(content)),
        ),
      ).rejects.toMatchObject({ kind: "invalid" });
    }
  });
  it("rejects truncated output, refusals, and missing completion fields", async () => {
    for (const response of [
      answer(JSON.stringify({ workloads: [extractedLine()] }), "length"),
      Response.json({
        choices: [{ finish_reason: "stop", message: { refusal: "No" } }],
      }),
      Response.json({}),
    ])
      await expect(
        extractIntake(
          payload(),
          "key",
          vi.fn<typeof fetch>().mockResolvedValue(response),
        ),
      ).rejects.toMatchObject({ kind: "invalid" });
  });
  it("converts provider failures and timeouts into safe error categories", async () => {
    await expect(
      extractIntake(
        payload(),
        "key",
        vi
          .fn<typeof fetch>()
          .mockResolvedValue(
            new Response("secret provider error", { status: 429 }),
          ),
      ),
    ).rejects.toMatchObject({ kind: "unavailable" });
    await expect(
      extractIntake(
        payload(),
        "key",
        vi
          .fn<typeof fetch>()
          .mockRejectedValue(new DOMException("timeout", "TimeoutError")),
      ),
    ).rejects.toMatchObject({ kind: "timeout" });
  });
  it("bounds streamed bodies before parsing", async () => {
    await expect(readBoundedText(new Response("12345"), 4)).rejects.toThrow(
      "Body too large",
    );
    expect(await readBoundedText(new Response("hello"), 5)).toBe("hello");
  });
});
