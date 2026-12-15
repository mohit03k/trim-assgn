import type { IntakeLine } from "../lib/intake";

export function extractedLine(patch: Partial<IntakeLine> = {}): IntakeLine {
  return {
    name: "Support",
    provider: "OpenAI",
    model: "gpt-6.3-astra",
    requests: 50000,
    inputTokens: 2000,
    outputTokens: 300,
    task: "Chat",
    quality: "Good enough is fine",
    repeatedPrefix: null,
    cacheHitRate: null,
    batchShare: null,
    routingShare: null,
    committedCapacity: null,
    inferredFields: ["task"],
    notes: "Task inferred from support chats.",
    ...patch,
  };
}
