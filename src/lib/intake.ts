import { z } from "zod";
import {
  createWorkload,
  providers,
  qualities,
  tasks,
  type Workload,
} from "./workload";

export const MAX_INTAKE_CHARACTERS = 4000;
export const MAX_INTAKE_WORKLOADS = 5;
export const intakeFields = [
  "name",
  "provider",
  "model",
  "requests",
  "inputTokens",
  "outputTokens",
  "task",
  "quality",
  "repeatedPrefix",
  "cacheHitRate",
  "batchShare",
  "routingShare",
  "committedCapacity",
] as const;
export type IntakeField = (typeof intakeFields)[number];
const integer = (max: number) => z.number().int().min(0).max(max).nullable();

// Required nullable keys distinguish missing facts from explicit zeroes.
export const intakeLineSchema = z
  .strictObject({
    name: z.string().max(80).nullable(),
    provider: z.enum(providers).nullable(),
    model: z.string().min(1).max(100).nullable(),
    requests: integer(1e9),
    inputTokens: integer(1e7),
    outputTokens: integer(1e7),
    task: z.enum(tasks).nullable(),
    quality: z.enum(qualities).nullable(),
    repeatedPrefix: integer(100),
    cacheHitRate: integer(100),
    batchShare: integer(100),
    routingShare: integer(100),
    committedCapacity: z.boolean().nullable(),
    inferredFields: z.array(z.enum(intakeFields)).max(intakeFields.length),
    notes: z.string().max(600),
  })
  .superRefine((line, ctx) => {
    if (new Set(line.inferredFields).size !== line.inferredFields.length)
      ctx.addIssue({ code: "custom", message: "Duplicate inferred field." });
    for (const key of line.inferredFields)
      if (line[key] === null)
        ctx.addIssue({
          code: "custom",
          message: "An inferred field must have a value.",
          path: [key],
        });
  });
export const intakeResultSchema = z.strictObject({
  workloads: z.array(intakeLineSchema).min(1).max(MAX_INTAKE_WORKLOADS),
});
export const intakeRequestSchema = z.strictObject({
  description: z.string().trim().min(20).max(MAX_INTAKE_CHARACTERS),
});
export type IntakeLine = z.infer<typeof intakeLineSchema>;
export type IntakeResult = z.infer<typeof intakeResultSchema>;

// Generated from the same schema used to validate the server's response.
export const intakeJsonSchema = z.toJSONSchema(intakeResultSchema, {
  target: "draft-7",
});

export const intakeFieldLabels: Record<IntakeField, string> = {
  name: "Workload name",
  provider: "Provider",
  model: "Current model",
  requests: "Requests / month",
  inputTokens: "Input tokens / request",
  outputTokens: "Output tokens / request",
  task: "Task",
  quality: "Quality requirement",
  repeatedPrefix: "Repeated prefix (%)",
  cacheHitRate: "Expected cache hits (%)",
  batchShare: "Requests that can wait (%)",
  routingShare: "Requests to route (%)",
  committedCapacity: "Assumed 20% commitment",
};
export const requiredIntakeFields = [
  "provider",
  "model",
  "requests",
  "inputTokens",
  "outputTokens",
  "task",
  "quality",
] as const;
export function missingIntakeFields(line: IntakeLine): IntakeField[] {
  return requiredIntakeFields.filter(
    (key) => line[key] === null || line[key] === "",
  );
}

export function reviewedIntakeToWorkloads(
  result: IntakeResult,
): Workload[] | null {
  const parsed = intakeResultSchema.safeParse(result);
  if (
    !parsed.success ||
    parsed.data.workloads.some((line) => missingIntakeFields(line).length)
  )
    return null;
  return parsed.data.workloads.map((line) => {
    const defaults = createWorkload();
    // Missing discount assumptions use these visible, conservative defaults.
    return {
      ...defaults,
      ...Object.fromEntries(
        intakeFields.flatMap((key) =>
          line[key] === null ? [] : [[key, line[key]]],
        ),
      ),
    } as Workload;
  });
}
