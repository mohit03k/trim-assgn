import { randomBytes } from "node:crypto";
import { modelCatalog, PRICING_CHECKED_AT } from "../model-catalog";
import { REVIEWED_OUTPUT_LIMIT, TIERS_CHECKED_AT } from "../model-tiers";
import {
  optimizationPolicyFor,
  OPTIMIZATION_PRICING_CHECKED_AT,
} from "../optimization-pricing";
import { recommendWorkloads } from "../recommendations";
import {
  savedReportSchema,
  saveReportRequestSchema,
  type SavedReport,
} from "../saved-report";
import type { Workload } from "../workload";

export function createReportSnapshot(
  workloads: Workload[],
): SavedReport | null {
  const input = saveReportRequestSchema.parse({ workloads });
  // Only enumerated, priced model IDs can enter a complete report. Free-text
  // workload names and original draft IDs are never copied into public storage.
  const lines = input.workloads.map((line, index) => ({
    ...line,
    id: `workload-${index + 1}`,
    name: "" as const,
  }));
  const report = recommendWorkloads(lines);
  if (!report.complete) return null;
  return savedReportSchema.parse({
    version: 1,
    id: randomBytes(16).toString("hex"),
    createdAt: new Date().toISOString(),
    lines,
    report,
    context: {
      currency: "USD",
      engineVersion: "2026-12-16.1",
      pricesCheckedAt: PRICING_CHECKED_AT,
      tiersCheckedAt: TIERS_CHECKED_AT,
      optimizationsCheckedAt: OPTIMIZATION_PRICING_CHECKED_AT,
      reviewedOutputLimit: REVIEWED_OUTPUT_LIMIT,
      policies: Object.fromEntries(
        modelCatalog.map((model) => [
          `${model.provider}:${model.id}`,
          optimizationPolicyFor(model),
        ]),
      ),
    },
  });
}
