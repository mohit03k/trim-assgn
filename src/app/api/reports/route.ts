import { isIP } from "node:net";
import { saveReportRequestSchema } from "@/lib/saved-report";
import { createReportSnapshot } from "@/lib/server/report-snapshot";
import { getReportStore } from "@/lib/server/report-store";
import { readBoundedText } from "@/lib/server/intake-provider";

export const runtime = "nodejs";
export const maxDuration = 30;
const headers = { "Cache-Control": "no-store" };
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

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (
    (origin && origin !== new URL(request.url).origin) ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("Save the report from the calculator page.", 403);
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return fail("Send workload fields as JSON.", 415);
  let body: unknown;
  try {
    body = JSON.parse(await readBoundedText(request, 64_000));
  } catch {
    return fail(
      "The workload could not be read or is too large. Your draft is still available.",
      400,
    );
  }
  const parsed = saveReportRequestSchema.safeParse(body);
  if (!parsed.success)
    return fail("Check your workload fields before saving a report.", 400);
  const snapshot = createReportSnapshot(parsed.data.workloads);
  if (!snapshot)
    return fail(
      "Resolve missing prices or quality requirements before sharing. All workloads need a complete comparison.",
      422,
    );
  try {
    const database = await getReportStore();
    const header = process.env.INTAKE_TRUSTED_IP_HEADER;
    const candidate = header ? request.headers.get(header)?.trim() : undefined;
    const ip = candidate && isIP(candidate) ? candidate : "shared";
    if (!(await database.admit(ip)))
      return fail(
        "Too many saved reports. Try again in a few minutes; your results are still available.",
        429,
        600,
      );
    await database.save(snapshot);
    return Response.json(
      { id: snapshot.id, path: `/report/${snapshot.id}` },
      { status: 201, headers },
    );
  } catch {
    return fail(
      "We couldn't save your report right now. Your results and local draft are still available. Please try again.",
      503,
    );
  }
}
