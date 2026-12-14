import type { ModelPrice } from "./model-catalog";
import { tasks, type Workload } from "./workload";

export type TaskTier = 0 | 1 | 2 | 3;
export const tierNames = [
  "Unrated",
  "Economy",
  "Balanced",
  "Frontier",
] as const;
export const TIERS_CHECKED_AT = "2026-12-14";
export const REVIEWED_OUTPUT_LIMIT = 8192;

export type ModelProfile = {
  tiers: Record<Workload["task"], TaskTier>;
  contextLimit: number;
  inputLimit?: number;
  source: string;
  rationale: string;
  tradeoff: string;
};

// Order: chat, extraction, summarisation, code, RAG, agents.
// These are Trim's conservative task policies, not provider benchmark scores.
function tiers(
  values: readonly [TaskTier, TaskTier, TaskTier, TaskTier, TaskTier, TaskTier],
) {
  return Object.fromEntries(
    tasks.map((task, index) => [task, values[index]]),
  ) as ModelProfile["tiers"];
}

const balanced = tiers([2, 2, 2, 2, 2, 2]);
const frontier = tiers([3, 3, 3, 3, 3, 3]);
const focused = tiers([1, 2, 1, 1, 1, 0]);
const openai = "https://developers.openai.com/api/docs/models/";
const claude = "https://platform.claude.com/docs/en/models/";
const google = "https://aistudio.google.com/docs/models/";

export const modelProfiles: Readonly<Record<string, ModelProfile>> = {
  "OpenAI:gpt-6.3-astra": {
    tiers: frontier,
    contextLimit: 1_000_000,
    inputLimit: 922_000,
    source: `${openai}gpt-6.3-astra`,
    rationale: "Positioned for demanding coding and research.",
    tradeoff:
      "Highest reasoning tier; smaller models may suffice for routine work.",
  },
  "OpenAI:gpt-6.2-sol": {
    tiers: balanced,
    contextLimit: 1_000_000,
    inputLimit: 922_000,
    source: `${openai}gpt-6.2-sol`,
    rationale: "Provider positions it for everyday coding and agents.",
    tradeoff:
      "Everyday reasoning; test difficult edge cases against a frontier model.",
  },
  "OpenAI:gpt-6-luna": {
    tiers: focused,
    contextLimit: 1_000_000,
    source: `${openai}gpt-6-luna`,
    rationale: "Designed for focused, high-volume tasks.",
    tradeoff:
      "Best shortlisted for bounded tasks; multi-step agents are not rated.",
  },
  "Anthropic:claude-fable-5-2": {
    tiers: frontier,
    contextLimit: 1_000_000,
    source: `${claude}fable-5-2/overview`,
    rationale: "Positioned for demanding reasoning and long-horizon agents.",
    tradeoff:
      "Targets demanding reasoning; same-tier alternatives still need evaluation.",
  },
  "Anthropic:claude-opus-5-5": {
    tiers: frontier,
    contextLimit: 1_000_000,
    source: `${claude}opus-5-5/overview`,
    rationale: "Positioned for long-running coding and knowledge work.",
    tradeoff:
      "Frontier coding option; Fable may still outperform it on harder tasks.",
  },
  "Anthropic:claude-sonnet-5-5": {
    tiers: balanced,
    contextLimit: 1_000_000,
    source: `${claude}sonnet-5-5/overview`,
    rationale: "Provider emphasizes the balance of speed and intelligence.",
    tradeoff:
      "Balanced default; demanding reasoning can require Opus or Fable.",
  },
  "Anthropic:claude-haiku-5-5": {
    tiers: focused,
    contextLimit: 1_000_000,
    source: `${claude}haiku-5-5/overview`,
    rationale:
      "Explicitly positioned for classification, extraction, and routing.",
    tradeoff: "Focused tasks first; long prompts increase its token rates.",
  },
  "Google:gemini-4-carbon": {
    tiers: frontier,
    contextLimit: 1_000_000,
    source: `${google}gemini-4-carbon`,
    rationale: "Positioned for complex engineering and autonomous agents.",
    tradeoff:
      "Strongest provider reasoning tier; routine work may use a smaller model.",
  },
  "Google:gemini-4-neon": {
    tiers: frontier,
    contextLimit: 1_000_000,
    source: `${google}gemini-4-neon`,
    rationale:
      "Provider describes frontier-level engineering and knowledge capabilities.",
    tradeoff:
      "Faster frontier option; verify hard reasoning cases against Carbon.",
  },
  "Google:gemini-4-hydrogen": {
    tiers: balanced,
    contextLimit: 1_000_000,
    source: `${google}gemini-4-hydrogen`,
    rationale: "Positioned for efficient everyday coding and agents.",
    tradeoff:
      "Everyday work rather than the provider's highest reasoning tier.",
  },
  "Mistral:mistral-large-4-0": {
    tiers: balanced,
    contextLimit: 1_000_000,
    source: "https://docs.mistral.ai/models/mistral-large-4-0",
    rationale:
      "Documents instruction, reasoning, agents, and document Q&A support.",
    tradeoff:
      "Broad open-weight option; no cross-provider frontier equivalence assumed.",
  },
  "Mistral:mistral-small-2603": {
    tiers: tiers([1, 2, 1, 1, 1, 1]),
    contextLimit: 256_000,
    source: "https://docs.mistral.ai/models/mistral-small-4-0-26-03",
    rationale:
      "Combines instruction, reasoning, and coding with structured outputs.",
    tradeoff:
      "Bounded tasks first; shorter reviewed context than million-token models.",
  },
  "Mistral:ministral-3b-2512": {
    tiers: tiers([1, 1, 1, 0, 0, 0]),
    contextLimit: 256_000,
    source: "https://docs.mistral.ai/models/ministral-3-3b-25-12",
    rationale: "Small edge model with chat and structured-output support.",
    tradeoff:
      "Simple tasks only in this policy; code, RAG, and agents remain unrated.",
  },
  "DeepSeek:deepseek-v4-pro": {
    tiers: balanced,
    contextLimit: 1_000_000,
    source: "https://api-docs.deepseek.com/quick_start/pricing/",
    rationale: "Documents thinking, structured output, and tool-call support.",
    tradeoff:
      "Reasoning and tools available; no cross-provider frontier equivalence assumed.",
  },
  "DeepSeek:deepseek-flash": {
    tiers: balanced,
    contextLimit: 1_000_000,
    source: "https://api-docs.deepseek.com/updates/",
    rationale:
      "Provider reports coding-agent and long-horizon improvements for the current version.",
    tradeoff:
      "Balanced candidate using peak-hour prices; prompt and harness behavior can differ.",
  },
  "Together:Qwen/Qwen4-Max": {
    tiers: balanced,
    contextLimit: 1_000_000,
    source: "https://www.together.ai/models/qwen4-max",
    rationale: "Documents flagship Qwen reasoning and agent capabilities.",
    tradeoff:
      "Family flagship; that alone does not establish cross-provider frontier quality.",
  },
  "Together:Qwen/Qwen3.7-Plus": {
    tiers: balanced,
    contextLimit: 1_000_000,
    source: "https://www.together.ai/models/qwen37-plus",
    rationale:
      "Documents coding, reasoning, structured output, and planning support.",
    tradeoff:
      "Versatile everyday option; validate tool behavior and difficult reasoning.",
  },
  "Together:Qwen/Qwen3.5-9B": {
    tiers: tiers([1, 2, 1, 1, 1, 1]),
    contextLimit: 262_144,
    source: "https://www.together.ai/models/qwen3-5-9b",
    rationale:
      "Documents small-model reasoning, coding, and native tool calling.",
    tradeoff:
      "Bounded tasks first; shorter context and limited evidence for complex agents.",
  },
};

export function profileFor(
  model: Pick<ModelPrice, "provider" | "id">,
): ModelProfile | undefined {
  return modelProfiles[`${model.provider}:${model.id}`];
}

export function minimumTier(
  line: Pick<Workload, "task" | "quality">,
): 1 | 2 | 3 {
  if (line.quality === "Must stay frontier") return 3;
  if (
    line.quality === "Good enough is fine" ||
    line.task === "Agentic / multi-step"
  )
    return 2;
  return 1;
}

export function fitsProfile(
  line: Pick<Workload, "inputTokens" | "outputTokens">,
  profile: ModelProfile,
) {
  return (
    line.outputTokens <= REVIEWED_OUTPUT_LIMIT &&
    line.inputTokens <= (profile.inputLimit ?? profile.contextLimit) &&
    line.inputTokens + line.outputTokens <= profile.contextLimit
  );
}
