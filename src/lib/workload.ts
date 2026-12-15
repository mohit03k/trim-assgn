export const providers = [
  "OpenAI",
  "Anthropic",
  "Google",
  "Mistral",
  "DeepSeek",
  "Groq",
  "Together",
] as const;
export const tasks = [
  "Chat",
  "Classification / extraction",
  "Summarisation",
  "Code generation",
  "RAG / Q&A",
  "Agentic / multi-step",
] as const;
export const qualities = [
  "Must stay frontier",
  "Good enough is fine",
  "Cheapest that works",
] as const;

export type Workload = {
  id: string;
  name: string;
  provider: (typeof providers)[number];
  model: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
  task: (typeof tasks)[number];
  quality: (typeof qualities)[number];
  repeatedPrefix: number;
  batchShare: number;
  cacheHitRate?: number;
  routingShare?: number;
  committedCapacity?: boolean;
};

export const STORAGE_KEY = "trim:workloads:v1";
export const MAX_WORKLOADS = 20;
export const DEFAULT_CACHE_HIT_RATE = 80;

export function createWorkload(): Workload {
  return {
    id: crypto.randomUUID(),
    name: "",
    provider: "OpenAI",
    model: "",
    requests: 10000,
    inputTokens: 1000,
    outputTokens: 250,
    task: "Chat",
    quality: "Good enough is fine",
    repeatedPrefix: 0,
    batchShare: 0,
    cacheHitRate: DEFAULT_CACHE_HIT_RATE,
    routingShare: 0,
    committedCapacity: false,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isWorkload(value: unknown): value is Workload {
  if (!isRecord(value)) return false;
  const text = (key: string, max: number) =>
    typeof value[key] === "string" && (value[key] as string).length <= max;
  const integer = (key: string, max: number) =>
    typeof value[key] === "number" &&
    Number.isSafeInteger(value[key]) &&
    (value[key] as number) >= 0 &&
    (value[key] as number) <= max;
  return (
    text("id", 100) &&
    Boolean(value.id) &&
    text("name", 80) &&
    text("model", 100) &&
    providers.includes(value.provider as Workload["provider"]) &&
    tasks.includes(value.task as Workload["task"]) &&
    qualities.includes(value.quality as Workload["quality"]) &&
    integer("requests", 1e9) &&
    integer("inputTokens", 1e7) &&
    integer("outputTokens", 1e7) &&
    integer("repeatedPrefix", 100) &&
    integer("batchShare", 100) &&
    (value.cacheHitRate === undefined || integer("cacheHitRate", 100)) &&
    (value.routingShare === undefined || integer("routingShare", 100)) &&
    (value.committedCapacity === undefined ||
      typeof value.committedCapacity === "boolean")
  );
}

export function parseSavedWorkloads(raw: string): Workload[] | null {
  try {
    const data: unknown = JSON.parse(raw);
    if (
      !Array.isArray(data) ||
      !data.length ||
      data.length > MAX_WORKLOADS ||
      !data.every(isWorkload)
    )
      return null;
    if (new Set(data.map((line) => line.id)).size !== data.length) return null;
    return data;
  } catch {
    return null;
  }
}

export function summarize(workloads: Workload[]) {
  return workloads.reduce(
    (total, line) => ({
      requests: total.requests + line.requests,
      input: total.input + line.requests * line.inputTokens,
      output: total.output + line.requests * line.outputTokens,
    }),
    { requests: 0, input: 0, output: 0 },
  );
}
