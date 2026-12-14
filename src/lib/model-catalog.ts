import type { Workload } from "./workload";

export const PRICING_CHECKED_AT = "2026-12-14";

export type TokenRates = { input: number; output: number };
export type ModelPrice = {
  provider: Workload["provider"];
  id: string;
  name: string;
  rates: TokenRates;
  source: string;
  longContext?: { aboveInputTokens: number; rates: TokenRates };
  note?: string;
};

const openai = "https://developers.openai.com/api/docs/models/";
const anthropic = "https://platform.claude.com/docs/en/about-claude/pricing";
const google = "https://aistudio.google.com/docs/pricing";
const mistral = "https://docs.mistral.ai/inference/pricing";
const deepseek = "https://api-docs.deepseek.com/quick_start/pricing/";
const together = "https://www.together.ai/pricing";
const peakNote =
  "Uses peak-hour rates for all requests. Off-peak traffic costs less; scheduling is not modeled yet.";

// USD per million billable text tokens, standard global service.
// These are price entries, not quality rankings or recommendations.
export const modelCatalog: readonly ModelPrice[] = [
  {
    provider: "OpenAI",
    id: "gpt-6.3-astra",
    name: "GPT-6.3 Astra",
    rates: { input: 8, output: 40 },
    source: `${openai}gpt-6.3-astra`,
    longContext: { aboveInputTokens: 272000, rates: { input: 16, output: 60 } },
  },
  {
    provider: "OpenAI",
    id: "gpt-6.2-sol",
    name: "GPT-6.2 Sol",
    rates: { input: 2, output: 10 },
    source: `${openai}gpt-6.2-sol`,
    longContext: { aboveInputTokens: 272000, rates: { input: 4, output: 15 } },
  },
  {
    provider: "OpenAI",
    id: "gpt-6-luna",
    name: "GPT-6 Luna",
    rates: { input: 0.1, output: 0.5 },
    source: `${openai}gpt-6-luna`,
    longContext: {
      aboveInputTokens: 272000,
      rates: { input: 0.2, output: 0.75 },
    },
  },
  {
    provider: "Anthropic",
    id: "claude-fable-5-2",
    name: "Claude Fable 5.2",
    rates: { input: 8, output: 40 },
    source: anthropic,
  },
  {
    provider: "Anthropic",
    id: "claude-opus-5-5",
    name: "Claude Opus 5.5",
    rates: { input: 4, output: 20 },
    source: anthropic,
  },
  {
    provider: "Anthropic",
    id: "claude-sonnet-5-5",
    name: "Claude Sonnet 5.5",
    rates: { input: 2, output: 10 },
    source: anthropic,
  },
  {
    provider: "Anthropic",
    id: "claude-haiku-5-5",
    name: "Claude Haiku 5.5",
    rates: { input: 0.1, output: 0.5 },
    source: anthropic,
    longContext: {
      aboveInputTokens: 100000,
      rates: { input: 0.5, output: 2.5 },
    },
  },
  {
    provider: "Google",
    id: "gemini-4-carbon",
    name: "Gemini 4 Carbon",
    rates: { input: 4, output: 20 },
    source: `${google}#gemini-4-carbon`,
  },
  {
    provider: "Google",
    id: "gemini-4-neon",
    name: "Gemini 4 Neon",
    rates: { input: 3, output: 15 },
    source: `${google}#gemini-4-neon`,
  },
  {
    provider: "Google",
    id: "gemini-4-hydrogen",
    name: "Gemini 4 Hydrogen",
    rates: { input: 1.5, output: 7.5 },
    source: `${google}#gemini-4-hydrogen`,
  },
  {
    provider: "Mistral",
    id: "mistral-large-4-0",
    name: "Mistral Large 4",
    rates: { input: 0.7, output: 2.1 },
    source: mistral,
  },
  {
    provider: "Mistral",
    id: "mistral-small-2603",
    name: "Mistral Small 4",
    rates: { input: 0.15, output: 0.6 },
    source: mistral,
  },
  {
    provider: "Mistral",
    id: "ministral-3b-2512",
    name: "Ministral 3 · 3B",
    rates: { input: 0.1, output: 0.1 },
    source: mistral,
  },
  {
    provider: "DeepSeek",
    id: "deepseek-v4-pro",
    name: "DeepSeek V4 Pro",
    rates: { input: 1.32, output: 3.96 },
    source: deepseek,
    note: peakNote,
  },
  {
    provider: "DeepSeek",
    id: "deepseek-flash",
    name: "DeepSeek V4.1 Flash",
    rates: { input: 0.3, output: 1.2 },
    source: deepseek,
    note: peakNote,
  },
  {
    provider: "Together",
    id: "Qwen/Qwen4-Max",
    name: "Qwen4 Max",
    rates: { input: 1.5, output: 4.5 },
    source: together,
  },
  {
    provider: "Together",
    id: "Qwen/Qwen3.7-Plus",
    name: "Qwen3.7 Plus",
    rates: { input: 0.32, output: 1.28 },
    source: together,
  },
  {
    provider: "Together",
    id: "Qwen/Qwen3.5-9B",
    name: "Qwen3.5 · 9B",
    rates: { input: 0.17, output: 0.25 },
    source: together,
  },
];

export function modelsForProvider(provider: Workload["provider"]) {
  return modelCatalog.filter((model) => model.provider === provider);
}

export function findModel(provider: Workload["provider"], id: string) {
  return modelCatalog.find(
    (model) => model.provider === provider && model.id === id,
  );
}

export function ratesForInput(model: ModelPrice, inputTokens: number) {
  return model.longContext && inputTokens > model.longContext.aboveInputTokens
    ? model.longContext.rates
    : model.rates;
}
