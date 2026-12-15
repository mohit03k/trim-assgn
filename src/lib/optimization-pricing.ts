import type { ModelPrice } from "./model-catalog";

export const OPTIMIZATION_PRICING_CHECKED_AT = "2026-12-15";
export type CacheRates = { read: number; write: number };
export type CacheRule = {
  rates: CacheRates;
  longRates?: CacheRates;
  minPrefixTokens: number;
  blockSize: number;
  minInputTokens?: number;
  uncachedTailTokens?: number;
  coldRequests: number;
  source: string;
  note: string;
};
export type BatchRule = {
  priceBasisPoints: number;
  stacksWithCache: boolean;
  source: string;
  note: string;
};
export type OptimizationPolicy = {
  cache?: CacheRule;
  batch?: BatchRule;
  cacheNote?: string;
  batchNote?: string;
};

const openaiCache =
  "https://developers.openai.com/api/docs/guides/prompt-caching";
const openaiPricing = "https://developers.openai.com/api/docs/pricing";
const claudeCache =
  "https://platform.claude.com/docs/en/build-with-claude/prompt-caching";
const claudeBatch =
  "https://platform.claude.com/docs/en/build-with-claude/batch-processing";
const googleCache = "https://aistudio.google.com/docs/caching";
const googlePricing = "https://aistudio.google.com/docs/pricing";
const mistralCache =
  "https://docs.mistral.ai/inference/conversations/advanced/prompt-caching";
const mistralBatch = "https://docs.mistral.ai/inference/batch-processing";
const halfBatch = (source: string, stacksWithCache = true): BatchRule => ({
  priceBasisPoints: 5000,
  stacksWithCache,
  source,
  note: stacksWithCache
    ? "50% batch rates apply to the delayed share, including verified cached-input rates."
    : "50% batch rates. Cache/batch stacking is unverified, so the delayed share uses whichever costs less.",
});

function openai(read: number, write: number): OptimizationPolicy {
  return {
    cache: {
      rates: { read, write },
      longRates: { read: read * 2, write: write * 2 },
      minPrefixTokens: 1024,
      blockSize: 1,
      coldRequests: 1,
      source: openaiCache,
      note: "Uses default 30-minute cache writes. Put reusable instructions in an eligible prefix; writes replace the normal rate for those tokens.",
    },
    batch: halfBatch(openaiPricing),
  };
}
function claude(
  read: number,
  write: number,
  longRates?: CacheRates,
): OptimizationPolicy {
  return {
    cache: {
      rates: { read, write },
      longRates,
      minPrefixTokens: 512,
      blockSize: 1,
      coldRequests: 1,
      source: claudeCache,
      note: "Uses 5-minute cache writes. Longer retention costs more; hits, including batch hits, are best-effort.",
    },
    batch: halfBatch(claudeBatch),
  };
}
function google(read: number, write: number): OptimizationPolicy {
  return {
    cache: {
      rates: { read, write },
      minPrefixTokens: 4096,
      minInputTokens: 4096,
      blockSize: 1,
      uncachedTailTokens: 2050,
      coldRequests: 1,
      source: googleCache,
      note: "No extra cache-write/storage charge in this snapshot. Conservatively requires a 4,096-token reusable prefix and leaves the trailing 2,050 input tokens uncached. Recheck announced pricing changes before January 12, 2027.",
    },
    batch: halfBatch(googlePricing),
  };
}

export const optimizationPolicies: Readonly<
  Record<string, OptimizationPolicy>
> = {
  "OpenAI:gpt-6.3-astra": openai(0.4, 10),
  "OpenAI:gpt-6.2-sol": openai(0.1, 2.5),
  "OpenAI:gpt-6-luna": openai(0.01, 0.125),
  "Anthropic:claude-fable-5-2": claude(0.2, 10),
  "Anthropic:claude-opus-5-5": claude(0.2, 5),
  "Anthropic:claude-sonnet-5-5": claude(0.1, 2.5),
  "Anthropic:claude-haiku-5-5": claude(0.01, 0.125, {
    read: 0.05,
    write: 0.625,
  }),
  "Google:gemini-4-carbon": google(0.2, 4),
  "Google:gemini-4-neon": google(0.15, 3),
  "Google:gemini-4-hydrogen": google(0.075, 1.5),
  "Mistral:mistral-large-4-0": {
    cache: {
      rates: { read: 0.07, write: 0.7 },
      minPrefixTokens: 64,
      blockSize: 64,
      coldRequests: 1,
      source: mistralCache,
      note: "Uses matching 64-token cache blocks and normal input rates for misses.",
    },
    batch: halfBatch(mistralBatch, false),
  },
  "Mistral:mistral-small-2603": {
    batch: halfBatch(mistralBatch, false),
    cacheNote:
      "No cached-input rate is published for this catalog model; no caching savings assumed.",
  },
  "Mistral:ministral-3b-2512": {
    batch: halfBatch(mistralBatch, false),
    cacheNote:
      "No cached-input rate is published for this catalog model; no caching savings assumed.",
  },
  "DeepSeek:deepseek-v4-pro": {
    cache: {
      rates: { read: 0.044, write: 1.32 },
      minPrefixTokens: 256,
      blockSize: 1,
      coldRequests: 2,
      source: "https://api-docs.deepseek.com/guides/kv_cache/",
      note: "Uses peak-hour cache prices. Assumes a matching prefix unit has persisted after two cold requests. The 256-token floor is a conservative estimator rule, not a published provider minimum.",
    },
    batchNote:
      "No verified batch discount for this model; delayed traffic keeps standard peak-hour pricing.",
  },
  "DeepSeek:deepseek-flash": {
    cache: {
      rates: { read: 0.006, write: 0.3 },
      minPrefixTokens: 256,
      blockSize: 1,
      coldRequests: 2,
      source: "https://api-docs.deepseek.com/guides/kv_cache/",
      note: "Uses peak-hour cache prices. Assumes a matching prefix unit has persisted after two cold requests. The 256-token floor is a conservative estimator rule, not a published provider minimum.",
    },
    batchNote:
      "No verified batch discount for this model; delayed traffic keeps standard peak-hour pricing.",
  },
  "Together:Qwen/Qwen4-Max": {
    cache: {
      rates: { read: 0.075, write: 1.5 },
      minPrefixTokens: 4096,
      blockSize: 1,
      coldRequests: 1,
      source: "https://www.together.ai/blog/qwen4-max",
      note: "Automatic caching at the published read price; misses use normal input pricing. The 4,096-token eligibility floor is a review assumption; confirm actual cache use in provider metadata.",
    },
    batchNote:
      "No verified discounted batch price for this catalog model; no batch savings assumed.",
  },
  "Together:Qwen/Qwen3.7-Plus": {
    cacheNote:
      "No verified cached-input rate for this catalog model; no caching savings assumed.",
    batchNote:
      "No verified discounted batch price for this catalog model; no batch savings assumed.",
  },
  "Together:Qwen/Qwen3.5-9B": {
    cacheNote:
      "No verified cached-input rate for this catalog model; no caching savings assumed.",
    batchNote:
      "No verified discounted batch price for this catalog model; no batch savings assumed.",
  },
};

export function optimizationPolicyFor(
  model: Pick<ModelPrice, "provider" | "id">,
): OptimizationPolicy {
  return (
    optimizationPolicies[`${model.provider}:${model.id}`] ?? {
      cacheNote: "Caching pricing is unverified for this model.",
      batchNote: "Batch pricing is unverified for this model.",
    }
  );
}
