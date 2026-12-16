import { z } from "zod";
import { formatCost } from "../cost-engine";
import {
  reportEmailPayloadSchema,
  type ReportEmailPayload,
} from "../report-email";
import type { SavedReport } from "../saved-report";
import { readBoundedText } from "./intake-provider";

export const EMAIL_RETRY_WINDOW_MS = 23 * 60 * 60 * 1000;
export function reportEmailConfig(env: NodeJS.ProcessEnv = process.env) {
  const key = env.RESEND_API_KEY?.trim();
  const from = z.string().email().safeParse(env.RESEND_FROM_EMAIL?.trim());
  if (!key || !from.success || !env.APP_URL)
    throw new Error("Report email is not configured.");
  const url = new URL(env.APP_URL);
  const local =
    env.NODE_ENV !== "production" &&
    url.protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    (!local && url.protocol !== "https:") ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/"
  )
    throw new Error("Invalid public app URL.");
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
      await response.body?.cancel();
      throw new Error("Email provider unavailable.");
    }
    const result = z
      .object({ id: z.string().uuid() })
      .parse(JSON.parse(await readBoundedText(response, 8000)));
    return result.id;
  } catch {
    // No provider error payloads or recipient details leave this adapter.
    throw new Error("Email delivery could not be confirmed.");
  }
}
