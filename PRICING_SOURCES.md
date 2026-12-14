# Pricing sources

Checked **2026-12-14**. All rates below are USD per **1 million billable text tokens**, standard global service. This is a checked-in snapshot, not a live feed. Recheck it before submission.

## OpenAI

| Model ID      | Input | Output | Official source                                                              | Checked    |
| ------------- | ----: | -----: | ---------------------------------------------------------------------------- | ---------- |
| gpt-6.3-astra |    $8 |    $40 | [Model pricing](https://developers.openai.com/api/docs/models/gpt-6.3-astra) | 2026-12-14 |
| gpt-6.2-sol   |    $2 |    $10 | [Model pricing](https://developers.openai.com/api/docs/models/gpt-6.2-sol)   | 2026-12-14 |
| gpt-6-luna    | $0.10 |  $0.50 | [Model pricing](https://developers.openai.com/api/docs/models/gpt-6-luna)    | 2026-12-14 |

Above 272,000 input tokens per request, use $16/$60 for Astra, $4/$15 for Sol, and $0.20/$0.75 for Luna, across the full request. The individual model pages explicitly describe these long-context rates; the interactive pricing table can show different processing/context tabs.

## Anthropic

| Model ID          | Input | Output | Official source                                                     | Checked    |
| ----------------- | ----: | -----: | ------------------------------------------------------------------- | ---------- |
| claude-fable-5-2  |    $8 |    $40 | [Pricing](https://platform.claude.com/docs/en/about-claude/pricing) | 2026-12-14 |
| claude-opus-5-5   |    $4 |    $20 | [Pricing](https://platform.claude.com/docs/en/about-claude/pricing) | 2026-12-14 |
| claude-sonnet-5-5 |    $2 |    $10 | [Pricing](https://platform.claude.com/docs/en/about-claude/pricing) | 2026-12-14 |
| claude-haiku-5-5  | $0.10 |  $0.50 | [Pricing](https://platform.claude.com/docs/en/about-claude/pricing) | 2026-12-14 |

Haiku prompts above 100,000 input tokens use $0.50 input / $2.50 output across the whole request. [Model IDs](https://platform.claude.com/docs/en/models/overview) were checked on the same date.

## Google

| Model ID          | Input | Output | Official source                                                       | Checked    |
| ----------------- | ----: | -----: | --------------------------------------------------------------------- | ---------- |
| gemini-4-carbon   |    $4 |    $20 | [Pricing](https://aistudio.google.com/docs/pricing#gemini-4-carbon)   | 2026-12-14 |
| gemini-4-neon     |    $3 |    $15 | [Pricing](https://aistudio.google.com/docs/pricing#gemini-4-neon)     | 2026-12-14 |
| gemini-4-hydrogen | $1.50 |  $7.50 | [Pricing](https://aistudio.google.com/docs/pricing#gemini-4-hydrogen) | 2026-12-14 |

Uses paid-tier text rates, even where a free tier exists. Output counts must include billed thinking tokens.

## Mistral

| Model ID           | Input | Output | Official source                                      | Checked    |
| ------------------ | ----: | -----: | ---------------------------------------------------- | ---------- |
| mistral-large-4-0  | $0.70 |  $2.10 | [Pricing](https://docs.mistral.ai/inference/pricing) | 2026-12-14 |
| mistral-small-2603 | $0.15 |  $0.60 | [Pricing](https://docs.mistral.ai/inference/pricing) | 2026-12-14 |
| ministral-3b-2512  | $0.10 |  $0.10 | [Pricing](https://docs.mistral.ai/inference/pricing) | 2026-12-14 |

IDs were cross-checked against the [Large](https://docs.mistral.ai/models/mistral-large-4-0), [Small](https://docs.mistral.ai/models/mistral-small-4-0-26-03), and [Ministral](https://docs.mistral.ai/models/ministral-3-3b-25-12) model pages.

## DeepSeek

| Model ID        | Input (cache miss) | Output | Official source                                               | Checked    |
| --------------- | -----------------: | -----: | ------------------------------------------------------------- | ---------- |
| deepseek-v4-pro |              $1.32 |  $3.96 | [Pricing](https://api-docs.deepseek.com/quick_start/pricing/) | 2026-12-14 |
| deepseek-flash  |              $0.30 |  $1.20 | [Pricing](https://api-docs.deepseek.com/quick_start/pricing/) | 2026-12-14 |

The estimate assumes all traffic is billed at peak rates, clearly stated beside the model. Off-peak rates are half these values. No scheduling split is collected yet. The official API lists two current model IDs, so a third model is not invented to satisfy the brief's three-per-provider request. Legacy Flash aliases point to the same model and do not count as separate models.

## Together

| Model ID          | Input | Output | Official source                            | Checked    |
| ----------------- | ----: | -----: | ------------------------------------------ | ---------- |
| Qwen/Qwen4-Max    | $1.50 |  $4.50 | [Pricing](https://www.together.ai/pricing) | 2026-12-14 |
| Qwen/Qwen3.7-Plus | $0.32 |  $1.28 | [Pricing](https://www.together.ai/pricing) | 2026-12-14 |
| Qwen/Qwen3.5-9B   | $0.17 |  $0.25 | [Pricing](https://www.together.ai/pricing) | 2026-12-14 |

IDs were cross-checked against [Qwen4 Max](https://www.together.ai/models/qwen4-max), [Qwen3.7 Plus](https://www.together.ai/models/qwen37-plus), and [Qwen3.5 9B](https://www.together.ai/models/qwen3-5-9b).

## Coverage and assumptions

- Groq remains a selectable provider so existing drafts survive. This increment does not include Groq prices. Its [official model page](https://console.groq.com/docs/models) lists Llama 3.1 8B and Llama 3.3 70B as sales-only; other Groq models have public rates and can be added later. Checked 2026-12-14.
- Unknown or old model IDs keep their original value and are shown as unpriced. They are never silently switched or counted as free.
- Formula: requests × (input tokens × input rate + output tokens × output rate) ÷ 1,000,000.
- Cost arithmetic uses integer nanodollars. Rounding happens only for display; positive amounts under a cent show `<$0.01`.
- These are uncached list-price estimates. Caching, batching, routing, committed discounts, tools, taxes, regional surcharges, and non-text modalities are not calculated yet.
- Average tokens are treated as a representative request. Actual bills can differ when requests straddle a pricing threshold. [MODEL_TIERS.md](MODEL_TIERS.md) documents the recommendation tiers and reviewed size budgets; a catalog price alone does not imply workload compatibility.

Cache and batch prices will be sourced with the next optimization increment before those levers are enabled.
