import { formatCost } from "./cost-engine";
import type { SavedReport } from "./saved-report";

export const REPORT_PREVIEW_SIZE = { width: 1200, height: 630 };
export function reportPreviewData(snapshot: SavedReport) {
  return {
    current: formatCost(snapshot.report.currentNanodollars),
    optimized: formatCost(snapshot.report.proposedNanodollars),
    monthly: formatCost(snapshot.report.monthlySavings),
    annual: formatCost(snapshot.report.annualSavings),
    hasSavings: snapshot.report.monthlySavings > 0n,
    workloads: snapshot.lines.length,
    savedDate: snapshot.createdAt.slice(0, 10),
  };
}
export type ReportPreviewData = ReturnType<typeof reportPreviewData>;
export function reportPreviewAlt(data: ReportPreviewData) {
  return `Trim report: ${data.monthly} potential monthly savings. Current ${data.current}/month; optimized ${data.optimized}/month. Estimates in USD.`;
}
