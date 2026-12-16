import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { publicAppOrigin } from "@/lib/server/app-origin";
import {
  REPORT_PREVIEW_SIZE,
  reportPreviewAlt,
  reportPreviewData,
} from "@/lib/report-preview";
import { formatCost } from "@/lib/cost-engine";
import { getSavedReport } from "@/lib/server/report-store";
import { RecommendationResults } from "@/components/recommendation-results";
import { TrimMark } from "@/components/trim-mark";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const loadReport = cache(getSavedReport);
type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const snapshot = await loadReport((await params).id);
  if (!snapshot) notFound();
  const title = `${formatCost(snapshot.report.monthlySavings)} potential monthly savings — Trim report`;
  const description = `A saved LLM cost comparison: ${formatCost(snapshot.report.currentNanodollars)} current monthly cost, ${formatCost(snapshot.report.proposedNanodollars)} optimized. Based on saved pricing and assumptions.`;
  const origin = publicAppOrigin();
  const reportUrl = new URL(`/report/${snapshot.id}`, origin).href;
  const image = {
    url: `${reportUrl}/preview`,
    ...REPORT_PREVIEW_SIZE,
    alt: reportPreviewAlt(reportPreviewData(snapshot)),
    type: "image/png",
  };
  return {
    metadataBase: origin,
    title,
    description,
    alternates: { canonical: reportUrl },
    robots: { index: false, follow: false },
    openGraph: {
      title,
      description,
      type: "website",
      url: reportUrl,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

export default async function ReportPage({ params }: Props) {
  const snapshot = await loadReport((await params).id);
  if (!snapshot) notFound();
  const date = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(snapshot.createdAt));
  return (
    <>
      <header className="bg-white">
        <nav
          aria-label="Report navigation"
          className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8 lg:px-12"
        >
          <Link
            href="/"
            className="flex items-center gap-2 text-[32px] font-extrabold tracking-[-0.07em]"
            aria-label="Trim home"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-ink">
              <TrimMark className="size-7" />
            </span>
            trim
          </Link>
          <Link
            href="/#workloads"
            className="pressable inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold"
          >
            Check your own savings <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </nav>
      </header>
      <main className="min-h-dvh bg-canvas-soft px-5 py-10 sm:px-8 sm:py-14 lg:px-12">
        <div className="mx-auto max-w-[1184px]">
          <Link
            href="/"
            className="pressable inline-flex min-h-11 items-center gap-2 text-sm font-medium"
          >
            <ArrowLeft size={16} aria-hidden="true" /> Back to calculator
          </Link>
          <div className="mt-6 mb-8 max-w-3xl">
            <p className="eyebrow">Saved comparison</p>
            <h1 className="mt-3 text-[clamp(2.3rem,5vw,4rem)] leading-[1.02] font-bold tracking-[-0.05em]">
              A smaller bill, worked out.
            </h1>
            <p className="mt-4 text-sm leading-6 text-body">
              Saved {date} UTC. This report preserves its original results and
              assumptions. It is an estimate; test model quality on your own
              prompts before making a change.
            </p>
            <p className="mt-2 text-xs leading-5 text-body">
              List prices checked {snapshot.context.pricesCheckedAt}; caching
              and batch prices checked {snapshot.context.optimizationsCheckedAt}
              . All amounts are USD. Workload names and contact details are
              excluded.
            </p>
          </div>
          <RecommendationResults
            lines={snapshot.lines}
            reportSnapshot={snapshot.report}
            context={snapshot.context}
          />
          <div className="mt-8 rounded-3xl bg-ink p-6 text-white sm:p-8">
            <p className="text-xl font-semibold tracking-tight">
              What could your team save?
            </p>
            <p className="mt-2 text-sm leading-6 text-white/75">
              Start with your own workloads and get a comparison with the
              assumptions laid out.
            </p>
            <Link
              href="/#workloads"
              className="pressable mt-5 inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-ink"
            >
              Try the free calculator{" "}
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}
