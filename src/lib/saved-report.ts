import { z } from "zod";
import { MAX_WORKLOADS, providers, qualities, tasks } from "./workload";

export const REPORT_VERSION = 1;
export const reportIdSchema = z.string().regex(/^[a-f0-9]{32}$/);
export const MAX_REPORT_BYTES = 1_500_000;
const integer = (max = Number.MAX_SAFE_INTEGER) =>
  z.number().int().min(0).max(max);
export const reportWorkloadSchema = z.strictObject({
  id: z.string().min(1).max(100),
  name: z.string().max(80),
  provider: z.enum(providers),
  model: z.string().min(1).max(100),
  requests: integer(1e9),
  inputTokens: integer(1e7),
  outputTokens: integer(1e7),
  task: z.enum(tasks),
  quality: z.enum(qualities),
  repeatedPrefix: integer(100),
  batchShare: integer(100),
  cacheHitRate: integer(100).optional(),
  routingShare: integer(100).optional(),
  committedCapacity: z.boolean().optional(),
});
export const saveReportRequestSchema = z
  .strictObject({
    workloads: z.array(reportWorkloadSchema).min(1).max(MAX_WORKLOADS),
  })
  .refine(
    (value) =>
      new Set(value.workloads.map((line) => line.id)).size ===
      value.workloads.length,
    "Duplicate workload IDs.",
  );

const money = z.bigint().min(0n);
const rate = z.number().finite().min(0);
const rates = z.strictObject({ input: rate, output: rate });
const text = z.string();
const source = z
  .string()
  .url()
  .refine((value) => new URL(value).protocol === "https:");
const tier = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);
const model = z.strictObject({
  provider: z.enum(providers),
  id: text,
  name: text,
  rates,
  source,
  longContext: z
    .strictObject({ aboveInputTokens: integer(), rates })
    .optional(),
  note: text.optional(),
});
const quote = z.strictObject({
  status: z.literal("priced"),
  model,
  rates,
  inputNanodollars: money,
  outputNanodollars: money,
  totalNanodollars: money,
  longContext: z.boolean(),
});
const profile = z.strictObject({
  tiers: z.record(z.enum(tasks), tier),
  contextLimit: integer(),
  inputLimit: integer().optional(),
  source,
  rationale: text,
  tradeoff: text,
});
const optimized = z.strictObject({
  status: z.literal("priced"),
  list: quote,
  afterCachingNanodollars: money,
  totalNanodollars: money,
  cachingSavings: money,
  batchSavings: money,
  eligiblePrefixTokens: integer(),
  cacheHitRate: integer(100),
  cacheHits: integer(),
  cacheWrites: integer(),
  eligibleBatchRequests: integer(),
  batchedRequests: integer(),
  notes: z.array(text),
});
const option = z.strictObject({
  quote,
  optimization: optimized,
  profile,
  tier,
  isCurrent: z.boolean(),
  totalNanodollars: money,
  committedSavings: money,
  routing: z
    .strictObject({
      easyRequests: integer(),
      retainedRequests: integer(),
      easy: optimized,
      retained: optimized,
    })
    .optional(),
});
const contributions = z.strictObject({
  modelChange: z.bigint(),
  routing: money,
  committed: money,
  caching: money,
  batch: money,
});
const recommendation = z.strictObject({
  status: z.enum(["switch", "optimize", "keep"]),
  reason: text,
  baseline: quote,
  chosen: option,
  options: z.array(option).min(1).max(3),
  requiredTier: tier,
  monthlySavings: money,
  contributions,
});
const cacheRates = z.strictObject({ read: rate, write: rate });
const policy = z.strictObject({
  cache: z
    .strictObject({
      rates: cacheRates,
      longRates: cacheRates.optional(),
      minPrefixTokens: integer(),
      blockSize: integer(),
      minInputTokens: integer().optional(),
      uncachedTailTokens: integer().optional(),
      coldRequests: integer(),
      source,
      note: text,
    })
    .optional(),
  batch: z
    .strictObject({
      priceBasisPoints: integer(10000),
      stacksWithCache: z.boolean(),
      source,
      note: text,
    })
    .optional(),
  cacheNote: text.optional(),
  batchNote: text.optional(),
});
export const reportContextSchema = z.strictObject({
  pricesCheckedAt: text,
  tiersCheckedAt: text,
  optimizationsCheckedAt: text,
  reviewedOutputLimit: integer(),
  policies: z.record(text, policy),
  currency: z.literal("USD"),
  engineVersion: z.literal("2026-12-16.1"),
});
export type ReportContext = z.infer<typeof reportContextSchema>;
export const savedReportSchema = z
  .strictObject({
    version: z.literal(REPORT_VERSION),
    id: reportIdSchema,
    createdAt: z.iso.datetime(),
    lines: z
      .array(
        reportWorkloadSchema.extend({
          name: z.literal(""),
          id: z.string().regex(/^workload-\d+$/),
        }),
      )
      .min(1)
      .max(MAX_WORKLOADS),
    context: reportContextSchema,
    report: z.strictObject({
      results: z
        .array(z.strictObject({ id: text, recommendation }))
        .min(1)
        .max(MAX_WORKLOADS),
      coveredCount: integer(MAX_WORKLOADS),
      complete: z.literal(true),
      currentNanodollars: money,
      proposedNanodollars: money,
      monthlySavings: money,
      annualSavings: money,
      contributions,
    }),
  })
  .superRefine((snapshot, ctx) => {
    const report = snapshot.report;
    const sum = Object.values(report.contributions).reduce((a, b) => a + b, 0n);
    if (
      snapshot.lines.length !== report.results.length ||
      report.coveredCount !== snapshot.lines.length ||
      report.currentNanodollars - report.proposedNanodollars !==
        report.monthlySavings ||
      report.monthlySavings !== sum ||
      report.annualSavings !== report.monthlySavings * 12n ||
      snapshot.lines.some((line, i) => line.id !== report.results[i]?.id)
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Saved report totals or workload references do not reconcile.",
      });
    }
  });
export type SavedReport = z.infer<typeof savedReportSchema>;

export function serializeSavedReport(snapshot: SavedReport) {
  const checked = savedReportSchema.parse(snapshot);
  const json = JSON.stringify(checked, (_, value) =>
    typeof value === "bigint" ? { $nanodollars: value.toString() } : value,
  );
  if (new TextEncoder().encode(json).length > MAX_REPORT_BYTES)
    throw new Error("Report is too large.");
  return json;
}
export function deserializeSavedReport(json: string): SavedReport {
  if (new TextEncoder().encode(json).length > MAX_REPORT_BYTES)
    throw new Error("Report is too large.");
  return savedReportSchema.parse(
    JSON.parse(json, (_, value) => {
      if (value && typeof value === "object" && "$nanodollars" in value) {
        if (
          Object.keys(value).length !== 1 ||
          typeof value.$nanodollars !== "string" ||
          !/^-?\d{1,24}$/.test(value.$nanodollars)
        )
          throw new Error("Invalid saved monetary value.");
        return BigInt(value.$nanodollars);
      }
      return value;
    }),
  );
}
