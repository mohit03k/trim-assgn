import {
  intakeJsonSchema,
  intakeResultSchema,
  type IntakeResult,
} from "../intake";
import { INTAKE_SYSTEM_PROMPT } from "./intake-prompt";

export const DEFAULT_INTAKE_MODEL = "qwen/qwen3.8-27b";
export const INTAKE_TIMEOUT_MS = 20_000;
export const INTAKE_MAX_COMPLETION_TOKENS = 4096;
export const INTAKE_RESERVATION_MICRODOLLARS = 130_000; // $0.13; no refunds, including failed calls.
export class IntakeProviderError extends Error {
  constructor(public readonly kind: "unavailable" | "timeout" | "invalid") {
    super(kind);
  }
}

export function makeIntakePayload(
  description: string,
  model = DEFAULT_INTAKE_MODEL,
) {
  // A model switch needs a reviewed price bound, not just an arbitrary env value.
  if (![DEFAULT_INTAKE_MODEL, "openai/gpt-oss-20b"].includes(model))
    throw new IntakeProviderError("unavailable");
  const payload = {
    model,
    temperature: 0,
    reasoning_effort: model === DEFAULT_INTAKE_MODEL ? "none" : "low",
    max_completion_tokens: INTAKE_MAX_COMPLETION_TOKENS,
    messages: [
      { role: "system", content: INTAKE_SYSTEM_PROMPT },
      { role: "user", content: description },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "workload_intake",
        strict: true,
        schema: intakeJsonSchema,
      },
    },
  };
  // Use the entire published 131,072-token context as the input bound,
  // plus the completion cap, at the highest reviewed rates of either model.
  // This deliberately over-reserves rather than estimating tokenizer output.
  const worstCaseMicrodollars = Math.ceil(
    131_072 * 0.8 + INTAKE_MAX_COMPLETION_TOKENS * 4,
  );
  if (worstCaseMicrodollars > INTAKE_RESERVATION_MICRODOLLARS)
    throw new IntakeProviderError("unavailable");
  return payload;
}

export async function readBoundedText(
  response: Response | Request,
  maxBytes: number,
) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Missing body");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new Error("Body too large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export async function extractIntake(
  payload: ReturnType<typeof makeIntakePayload>,
  apiKey: string,
  fetcher: typeof fetch = fetch,
): Promise<IntakeResult> {
  try {
    const response = await fetcher(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(INTAKE_TIMEOUT_MS),
        cache: "no-store",
      },
    );
    if (!response.ok) {
      await response.body?.cancel();
      throw new IntakeProviderError("unavailable");
    }
    const envelope = JSON.parse(await readBoundedText(response, 64_000));
    const choice = envelope?.choices?.[0];
    if (
      choice?.finish_reason !== "stop" ||
      typeof choice?.message?.content !== "string"
    )
      throw new IntakeProviderError("invalid");
    const parsed = intakeResultSchema.safeParse(
      JSON.parse(choice.message.content),
    );
    if (!parsed.success) throw new IntakeProviderError("invalid");
    return parsed.data;
  } catch (error) {
    if (error instanceof IntakeProviderError) throw error;
    if (
      error instanceof Error &&
      ["TimeoutError", "AbortError"].includes(error.name)
    )
      throw new IntakeProviderError("timeout");
    if (
      error instanceof SyntaxError ||
      (error instanceof TypeError && error.message.includes("encoded"))
    )
      throw new IntakeProviderError("invalid");
    throw new IntakeProviderError("unavailable");
  }
}
