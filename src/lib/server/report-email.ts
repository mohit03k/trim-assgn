import { z } from "zod";
import { formatCost } from "../cost-engine";
import {
  reportEmailPayloadSchema,
  type ReportEmailPayload,
} from "../report-email";
import type { SavedReport } from "../saved-report";
import { publicAppOrigin } from "./app-origin";
import { readBoundedText } from "./intake-provider";

export const EMAIL_RETRY_WINDOW_MS = 23 * 60 * 60 * 1000;
export type ReportEmailFailure =
  | "test-recipient"
  | "sender-domain"
  | "authentication"
  | "provider-limit"
  | "in-progress"
  | "conflict"
  | "timeout"
  | "network"
  | "invalid-response"
  | "provider";
export class ReportEmailError extends Error {
  constructor(public readonly reason: ReportEmailFailure) {
    super("Email delivery could not be confirmed.");
  }
}
function providerFailure(
  status: number,
  name: string,
  message: string,
): ReportEmailFailure {
  const lower = message.toLowerCase();
  if (status === 403 && lower.includes("only send testing emails"))
    return "test-recipient";
  if (
    status === 403 &&
    lower.includes("domain") &&
    lower.includes("not verified")
  )
    return "sender-domain";
  if (
    status === 401 ||
    [
      "invalid_permission",
      "restricted_api_key",
      "suspended_api_key",
      "missing_api_key",
    ].includes(name) ||
    lower.includes("api key is invalid")
  )
    return "authentication";
  if (status === 429) return "provider-limit";
  if (name === "concurrent_idempotent_requests") return "in-progress";
  if (name === "invalid_idempotent_request") return "conflict";
  return "provider";
}

export function reportEmailConfig(env: NodeJS.ProcessEnv = process.env) {
  const key = env.RESEND_API_KEY?.trim();
  const from = z.string().email().safeParse(env.RESEND_FROM_EMAIL?.trim());
  if (!key || !from.success || !env.APP_URL)
    throw new Error("Report email is not configured.");
  const url = publicAppOrigin(env);
  return { key, from: from.data, origin: url.origin };
}

export function makeReportEmail(
  snapshot: SavedReport,
  email: string,
  config: ReturnType<typeof reportEmailConfig>,
): ReportEmailPayload {
  const url = `${config.origin}/report/${snapshot.id}`;
  const current = formatCost(snapshot.report.currentNanodollars);
  const optimized = formatCost(snapshot.report.proposedNanodollars);
  const savings = formatCost(snapshot.report.monthlySavings);
  const annual = formatCost(snapshot.report.annualSavings);
  return reportEmailPayloadSchema.parse({
    from: `Trim <${config.from}>`,
    to: [email],
    subject: "Your Trim savings report",
    text: `Your Trim savings report\n\nCurrent estimate: ${current}/month\nOptimized estimate: ${optimized}/month\nPotential savings: ${savings}/month (${annual}/year)\n\nOpen your saved report: ${url}\n\nThese are estimates based on saved prices and assumptions. Test model quality before switching. Anyone with the report link can view its models, usage, and savings. Contact details are private.\n\nYou requested this report email. This does not subscribe you to marketing.`,
    html: `<div style="background:#f1ede5;padding:32px 16px;font-family:Arial,sans-serif;color:#241b14"><div style="max-width:520px;margin:auto;background:#fff;border-radius:20px;padding:32px"><p style="font-size:28px;font-weight:800;margin:0 0 24px">trim</p><h1 style="font-size:26px;line-height:1.2">Your comparison, saved.</h1><p style="color:#5c5148;line-height:1.6">Here is the report you requested.</p><p style="line-height:1.8">Current estimate: <strong>${current}/month</strong><br>Optimized estimate: <strong>${optimized}/month</strong><br>Potential savings: <strong>${savings}/month</strong> (${annual}/year)</p><p style="margin:28px 0"><a href="${url}" style="display:inline-block;background:#ffbf59;color:#241b14;text-decoration:none;font-weight:600;padding:16px 24px;border-radius:999px">Open saved report</a></p><p style="font-size:12px;line-height:1.7;color:#5c5148">Estimates use saved prices and assumptions. Test model quality before switching. Anyone with the link can view the public report; contact details stay private.</p><p style="font-size:12px;line-height:1.7;color:#5c5148">You requested this email. You have not been subscribed to marketing.</p></div></div>`,
  });
}

export async function sendReportEmail(
  payload: ReportEmailPayload,
  deliveryId: string,
  key: string,
  fetcher: typeof fetch = fetch,
): Promise<string> {
  try {
    const response = await fetcher("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `trim-report/${deliveryId}`,
      },
      body: JSON.stringify(reportEmailPayloadSchema.parse(payload)),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
      redirect: "error",
    });
    if (!response.ok) {
      let name = "";
      let message = "";
      try {
        const details = z
          .object({ name: z.string(), message: z.string() })
          .parse(JSON.parse(await readBoundedText(response, 8000)));
        name = details.name;
        message = details.message;
      } catch {
        /* Classify by HTTP status if the error body cannot be read. */
      }
      throw new ReportEmailError(
        providerFailure(response.status, name, message),
      );
    }
    const result = z
      .object({ id: z.string().uuid() })
      .parse(JSON.parse(await readBoundedText(response, 8000)));
    return result.id;
  } catch (error) {
    if (error instanceof ReportEmailError) throw error;
    if (
      error instanceof Error &&
      ["TimeoutError", "AbortError"].includes(error.name)
    )
      throw new ReportEmailError("timeout");
    if (error instanceof SyntaxError || error instanceof z.ZodError)
      throw new ReportEmailError("invalid-response");
    // Raw provider errors, recipients, and keys are never returned to the browser.
    throw new ReportEmailError("network");
  }
}
