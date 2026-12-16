import { isIP } from "node:net";
import { reportIdSchema } from "@/lib/saved-report";
import { reportEmailRequestSchema } from "@/lib/report-email";
import { getReportStore } from "@/lib/server/report-store";
import {
  EMAIL_RETRY_WINDOW_MS,
  makeReportEmail,
  reportEmailConfig,
  sendReportEmail,
} from "@/lib/server/report-email";
import { readBoundedText } from "@/lib/server/intake-provider";

export const runtime = "nodejs";
export const maxDuration = 60;
const headers = { "Cache-Control": "no-store" };
const queued = () =>
  Response.json({ status: "queued" }, { status: 202, headers });
const fail = (error: string, status: number, retryAfter?: number) =>
  Response.json(
    { error },
    {
      status,
      headers: {
        ...headers,
        ...(retryAfter ? { "Retry-After": String(retryAfter) } : {}),
      },
    },
  );

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const origin = request.headers.get("origin");
  if (
    (origin && origin !== new URL(request.url).origin) ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("Request the email from the calculator page.", 403);
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return fail("Send contact details as JSON.", 415);
  const id = (await params).id;
  if (!reportIdSchema.safeParse(id).success)
    return fail("That saved report could not be found.", 404);
  let body: unknown;
  try {
    body = JSON.parse(await readBoundedText(request, 4000));
  } catch {
    return fail("The form could not be read or is too large.", 400);
  }
  const parsed = reportEmailRequestSchema.safeParse(body);
  if (!parsed.success)
    return fail(
      "Enter a valid email. Company names can be up to 120 characters.",
      400,
    );
  if (parsed.data.website) return queued();
  let config: ReturnType<typeof reportEmailConfig>;
  try {
    config = reportEmailConfig();
  } catch {
    return fail(
      "Email delivery isn't enabled right now. Your saved report link still works.",
      503,
    );
  }

  try {
    const database = await getReportStore();
    const snapshot = await database.get(id);
    if (!snapshot) return fail("That saved report could not be found.", 404);
    const trusted = process.env.INTAKE_TRUSTED_IP_HEADER;
    const candidate = trusted
      ? request.headers.get(trusted)?.trim()
      : undefined;
    const ip = candidate && isIP(candidate) ? candidate : "shared";
    const admission = await database.admitEmail(ip, parsed.data.email);
    if (admission !== "allowed")
      return fail(
        "Too many email requests. Use the saved link for now and try again later.",
        429,
        admission === "recipient-limit"
          ? 86400 - (Math.floor(Date.now() / 1000) % 86400)
          : 600,
      );
    const delivery = await database.prepareEmail(
      id,
      parsed.data.email,
      parsed.data.company,
      makeReportEmail(snapshot, parsed.data.email, config),
    );
    if (delivery.status === "accepted") return queued();
    if (
      Date.now() - new Date(delivery.createdAt).getTime() >=
      EMAIL_RETRY_WINDOW_MS
    )
      return fail(
        "We couldn't confirm the earlier email. Use the saved link or create a new report to request another email.",
        409,
      );
    const providerId = await sendReportEmail(
      delivery.payload,
      delivery.id,
      config.key,
    );
    await database.markEmailAccepted(delivery.id, providerId);
    return queued();
  } catch {
    return fail(
      "We couldn't confirm the email. Your report link still works. Try sending again; retries reuse the same request.",
      503,
    );
  }
}
