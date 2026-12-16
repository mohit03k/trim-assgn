import { ImageResponse } from "next/og";
import { ReportPreviewImage } from "@/components/report-preview-image";
import { REPORT_PREVIEW_SIZE, reportPreviewData } from "@/lib/report-preview";
import { getSavedReport } from "@/lib/server/report-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const snapshot = await getSavedReport((await params).id);
    if (!snapshot)
      return new Response("Report not found.", {
        status: 404,
        headers: { "Cache-Control": "no-store" },
      });
    return new ImageResponse(
      <ReportPreviewImage data={reportPreviewData(snapshot)} />,
      {
        ...REPORT_PREVIEW_SIZE,
        headers: {
          "Cache-Control": "public, max-age=3600",
          "X-Robots-Tag": "noindex",
        },
      },
    );
  } catch {
    return new Response("Report preview is temporarily unavailable.", {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
