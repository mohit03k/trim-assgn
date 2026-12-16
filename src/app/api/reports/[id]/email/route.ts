import { isCalculatorRequest } from "@/lib/server/request-origin";
import { isIP } from "node:net";
import { reportIdSchema } from "@/lib/saved-report";
import { reportEmailRequestSchema } from "@/lib/report-email";
import { getReportStore } from "@/lib/server/report-store";
import {
  EMAIL_RETRY_WINDOW_MS,
  ReportEmailError,
  type ReportEmailFailure,
  makeReportEmail,
  reportEmailConfig,
  sendReportEmail,
} from "@/lib/server/report-email";
import { readBoundedText } from "@/lib/server/intake-provider";

export const runtime = "nodejs";
export const maxDuration = 60;
const deliveryFailures: Record<
  ReportEmailFailure,
  { message: string; status: number }
> = {
  "test-recipient": {
    status: 422,
    message:
      "Resend's test sender only allows the email address associated with the API key's Resend account. Check the recipient and account, or use a verified sending domain.",
  },
  "sender-domain": {
    status: 503,
    message:
      "Resend rejected the sender domain. Verify it and check RESEND_FROM_EMAIL. After changing the sender, save a new report to start a new email request.",
  },
  authentication: {
    status: 503,
    message:
      "Resend rejected the API key or its sending permissions. Check RESEND_API_KEY and the key's account/domain permissions, then restart the server.",
  },
  "provider-limit": {
    status: 503,
    message:
      "Resend's sending rate or quota limit was reached. Check usage in Resend and try again after that limit resets.",
  },
  "in-progress": {
    status: 409,
    message:
      "The previous email request is still processing. Wait a few seconds before retrying.",
  },
  conflict: {
    status: 409,
    message:
      "Resend found conflicting details for this email request. Save a new report to start a fresh request.",
  },
  timeout: {
    status: 504,
    message:
      "Resend did not confirm before the timeout. Check your inbox, then retry if needed; the same request ID will be reused.",
  },
  network: {
    status: 503,
    message:
      "The server couldn't connect to Resend. Check the server's network connection and retry.",
  },
  "invalid-response": {
    status: 502,
    message:
      "Resend returned a response we couldn't validate. Check the Resend email log before retrying.",
  },
  provider: {
    status: 503,
    message:
      "Resend couldn't accept the email right now. Check the Resend API log for the failed request, then retry.",
  },
};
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
  if (!isCalculatorRequest(request))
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

  let recordingAcceptance = false;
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
    recordingAcceptance = true;
    await database.markEmailAccepted(delivery.id, providerId);
    return queued();
  } catch (error) {
    if (error instanceof ReportEmailError) {
      const failure = deliveryFailures[error.reason];
      return Response.json(
        {
          error: `${failure.message} Your saved report link still works.`,
          code: `email_${error.reason}`,
        },
        { status: failure.status, headers },
      );
    }
    return fail(
      recordingAcceptance
        ? "Resend accepted the email, but we couldn't record its status. Check your inbox. Your saved report link still works."
        : "We couldn't save the email request. Your report link still works. Please try again.",
      503,
    );
  }
}
