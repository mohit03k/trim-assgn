import { isIP } from "node:net";
import { intakeRequestSchema } from "@/lib/intake";
import { reserveIntakeAttempt } from "@/lib/server/intake-guard";
import {
  DEFAULT_INTAKE_MODEL,
  extractIntake,
  IntakeProviderError,
  makeIntakePayload,
  readBoundedText,
} from "@/lib/server/intake-provider";

export const runtime = "nodejs";
export const maxDuration = 30;
const headers = { "Cache-Control": "no-store" };
const fail = (message: string, status: number, retryAfter?: number) =>
  Response.json(
    { error: `${message} You can still fill in the form manually.` },
    {
      status,
      headers: {
        ...headers,
        ...(retryAfter ? { "Retry-After": String(retryAfter) } : {}),
      },
    },
  );

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (
    (origin && origin !== new URL(request.url).origin) ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("This request must come from the calculator.", 403);
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return fail("Send a JSON workload description.", 415);
  let body: unknown;
  try {
    body = JSON.parse(await readBoundedText(request, 24_000));
  } catch {
    return fail("The description is too large or could not be read.", 400);
  }
  const input = intakeRequestSchema.safeParse(body);
  if (!input.success)
    return fail("Use a description between 20 and 4,000 characters.", 400);
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey || process.env.AI_INTAKE_ENABLED === "false")
    return fail("AI intake is not enabled on this deployment.", 503);

  try {
    const payload = makeIntakePayload(
      input.data.description,
      process.env.GROQ_MODEL || DEFAULT_INTAKE_MODEL,
    );
    // Configure only a header that your deployment proxy overwrites. With no
    // trusted header all callers share a conservative rate bucket.
    const ipHeader = process.env.INTAKE_TRUSTED_IP_HEADER;
    const forwarded = ipHeader
      ? request.headers.get(ipHeader)?.trim()
      : undefined;
    const ip = forwarded && isIP(forwarded) ? forwarded : "shared";
    const admission = await reserveIntakeAttempt(apiKey, ip);
    if (admission === "rate-limit")
      return fail("Too many descriptions. Try again in 10 minutes.", 429, 600);
    if (admission === "daily-cap")
      return fail(
        "Today's AI allowance has been used. It resets at midnight UTC.",
        429,
        86400 - (Math.floor(Date.now() / 1000) % 86400),
      );
    const result = await extractIntake(payload, apiKey);
    return Response.json(result, { headers });
  } catch (error) {
    if (error instanceof IntakeProviderError) {
      if (error.kind === "timeout")
        return fail(
          "AI intake took too long. Your draft has not changed.",
          504,
        );
      if (error.kind === "invalid")
        return fail(
          "AI returned fields we could not validate. Your draft has not changed.",
          502,
        );
    }
    // Never echo provider responses, submitted descriptions, credentials, or stack traces.
    return fail(
      "AI intake is unavailable right now. Your draft has not changed.",
      503,
    );
  }
}
