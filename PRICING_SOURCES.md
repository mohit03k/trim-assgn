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
- Baselines are uncached list-price estimates. Caching and batching are estimated separately using the rules below. Routing uses a user-entered split with each leg priced separately. The optional Meterline committed-capacity discount is a fictional 20% assumption on remaining optimized spend, not a provider-sourced rate; see OPTIMIZATION_LOGIC.md. Tools, taxes, regional surcharges, and non-text modalities are not calculated.
- Average tokens are treated as a representative request. Actual bills can differ when requests straddle a pricing threshold. [MODEL_TIERS.md](MODEL_TIERS.md) documents the recommendation tiers and reviewed size budgets; a catalog price alone does not imply workload compatibility.

## Cache and batch snapshot — checked 2026-12-15

Rates below are USD per 1M tokens. “Write/miss” replaces the ordinary input charge for the eligible prefix; it is not an additive fee. A normal-rate miss does not imply a separate cache storage charge.

| Model                              |  Cache read |        Cache write/miss | Batch price factor       | Official source                                                                                                                                                                                       | Checked    |
| ---------------------------------- | ----------: | ----------------------: | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| GPT-6.3 Astra                      |       $0.40 |                     $10 | 50%, stacking            | [Model pricing](https://developers.openai.com/api/docs/models/gpt-6.3-astra), [batch tier](https://developers.openai.com/api/docs/pricing)                                                            | 2026-12-15 |
| GPT-6.2 Sol                        |       $0.10 |                   $2.50 | 50%, stacking            | [Model pricing](https://developers.openai.com/api/docs/models/gpt-6.2-sol), [batch tier](https://developers.openai.com/api/docs/pricing)                                                              | 2026-12-15 |
| GPT-6 Luna                         |       $0.01 |                  $0.125 | 50%, stacking            | [Model pricing](https://developers.openai.com/api/docs/models/gpt-6-luna), [batch tier](https://developers.openai.com/api/docs/pricing)                                                               | 2026-12-15 |
| Claude Fable 5.2                   |       $0.20 |                     $10 | 50%, stacking            | [Caching rates](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [batch rules](https://platform.claude.com/docs/en/build-with-claude/batch-processing)                          | 2026-12-15 |
| Claude Opus 5.5                    |       $0.20 |                      $5 | 50%, stacking            | [Caching rates](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [batch rules](https://platform.claude.com/docs/en/build-with-claude/batch-processing)                          | 2026-12-15 |
| Claude Sonnet 5.5                  |       $0.10 |                   $2.50 | 50%, stacking            | [Caching rates](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [batch rules](https://platform.claude.com/docs/en/build-with-claude/batch-processing)                          | 2026-12-15 |
| Claude Haiku 5.5                   |       $0.01 |                  $0.125 | 50%, stacking            | [Caching rates](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [batch rules](https://platform.claude.com/docs/en/build-with-claude/batch-processing)                          | 2026-12-15 |
| Gemini 4 Carbon                    |       $0.20 |         $4 normal input | 50%, stacking            | [Pricing](https://aistudio.google.com/docs/pricing#gemini-4-carbon), [caching](https://aistudio.google.com/docs/caching)                                                                              | 2026-12-15 |
| Gemini 4 Neon                      |       $0.15 |         $3 normal input | 50%, stacking            | [Pricing](https://aistudio.google.com/docs/pricing#gemini-4-neon), [caching](https://aistudio.google.com/docs/caching)                                                                                | 2026-12-15 |
| Gemini 4 Hydrogen                  |      $0.075 |      $1.50 normal input | 50%, stacking            | [Pricing](https://aistudio.google.com/docs/pricing#gemini-4-hydrogen), [caching](https://aistudio.google.com/docs/caching)                                                                            | 2026-12-15 |
| Mistral Large 4                    |       $0.07 |      $0.70 normal input | 50%, no stacking modeled | [Pricing](https://docs.mistral.ai/inference/pricing), [caching](https://docs.mistral.ai/inference/conversations/advanced/prompt-caching), [batch](https://docs.mistral.ai/inference/batch-processing) | 2026-12-15 |
| Mistral Small 4                    |  Unverified |              Unverified | 50%                      | [Pricing](https://docs.mistral.ai/inference/pricing), [batch](https://docs.mistral.ai/inference/batch-processing)                                                                                     | 2026-12-15 |
| Ministral 3B                       |  Unverified |              Unverified | 50%                      | [Pricing](https://docs.mistral.ai/inference/pricing), [batch](https://docs.mistral.ai/inference/batch-processing)                                                                                     | 2026-12-15 |
| DeepSeek V4 Pro                    | $0.044 peak | $1.32 peak normal input | Unverified               | [Pricing](https://api-docs.deepseek.com/quick_start/pricing/), [prefix-unit rules](https://api-docs.deepseek.com/guides/kv_cache/)                                                                    | 2026-12-15 |
| DeepSeek V4.1 Flash                | $0.006 peak | $0.30 peak normal input | Unverified               | [Pricing](https://api-docs.deepseek.com/quick_start/pricing/), [prefix-unit rules](https://api-docs.deepseek.com/guides/kv_cache/)                                                                    | 2026-12-15 |
| Together Qwen4 Max                 |      $0.075 |      $1.50 normal input | Unverified               | [Current list rates](https://www.together.ai/pricing), [automatic caching](https://www.together.ai/blog/qwen4-max)                                                                                    | 2026-12-15 |
| Together Qwen3.7 Plus / Qwen3.5 9B |  Unverified |              Unverified | Unverified               | [Selected-model pricing](https://www.together.ai/pricing), [batch overview](https://docs.together.ai/docs/inference/batch/overview)                                                                   | 2026-12-15 |

### Eligibility and assumptions

- **OpenAI:** [Prompt-cache rules](https://developers.openai.com/api/docs/guides/prompt-caching) specify a 1,024-token prefix minimum and exact cache boundaries for the catalog's model generation. Use default 30-minute writes. Above 272,000 total input tokens, read/write rates double; normal long-context output prices still apply. The [Batch API](https://developers.openai.com/api/docs/guides/batch) uses a 24-hour completion window.
- **Anthropic:** The catalog's models have a 512-token cache minimum. Use 5-minute writes. Haiku prompts above 100,000 input tokens use $0.05 cache reads and $0.625 writes. [Caching and batch discounts stack](https://platform.claude.com/docs/en/build-with-claude/batch-processing), but hits are best-effort. Cache-hit assumptions do not guarantee retention within the TTL.
- **Google:** This snapshot predates the announced January 12, 2027 cache-write pricing change. [Current caching rules](https://aistudio.google.com/docs/caching) have no extra write/storage charge and support cache discounts on batch. The estimator requires a conservative 4,096-token eligible shared prefix and leaves 2,050 trailing tokens uncached. This is stricter than the documented 4,096-token input floor. Recheck pricing before the announced change takes effect.
- **Mistral:** Cache blocks are 64 tokens. Only Large 4 has a verified cache price in this catalog. Although batch is 50% of normal pricing with a default 24-hour job timeout, stacking is not verified here. Compare cache-only and uncached-batch plans for delayed requests; never multiply both discounts without evidence.
- **DeepSeek:** Match a complete persisted prefix unit. The common-prefix example needs two initial requests before reuse; this estimator leaves two cold misses. Its 256-token prefix floor is an explicit review assumption, not a published minimum or the old 64-token block rule. Uses peak prices only; no off-peak or unverified batch reduction is applied.
- **Together:** Qwen4 Max's automatic cache-read price is published, while no separate write rate is listed; misses use normal input pricing. Its 4,096-token floor is an explicit estimator assumption because a current provider minimum was not verified. The [batch docs](https://docs.together.ai/docs/inference/batch/overview) describe discounts on selected models, so no universal 50% discount is applied to these entries without a verified discounted rate.

Unknown rates contribute zero savings, rather than guessed discounts. Exact formulas and traffic-pool assumptions are in [OPTIMIZATION_LOGIC.md](OPTIMIZATION_LOGIC.md).

## Intake API pricing and spend reservation

Checked **2026-12-15** against Groq's [official model catalog](https://console.groq.com/docs/models). These rates protect the extraction endpoint; they do not add Groq workload recommendations to the calculator catalog.

| Intake model         | Input / 1M tokens | Output / 1M tokens | Published context | Use                                                |
| -------------------- | ----------------: | -----------------: | ----------------: | -------------------------------------------------- |
| `qwen/qwen3.8-27b`   |             $0.80 |              $4.00 |           131,072 | Default; preview, reasoning disabled               |
| `openai/gpt-oss-20b` |             $0.17 |              $0.36 |           131,072 | Configurable production alternative; low reasoning |

Both support [strict JSON Schema output](https://console.groq.com/docs/structured-outputs). The endpoint caps completions at 4,096 tokens. For either model, it conservatively bounds one call at the higher rates across the allowlist: `131,072 × $0.80 / 1M + 4,096 × $4.00 / 1M = $0.1212416`. This deliberately uses the entire context as input and still adds the completion cap, so the bound exceeds a feasible full-context bill. Each call reserves **$0.13**, including failed attempts, with no refunds. The $5 daily reservation budget admits at most 38 attempts. Recheck prices and context limits before changing models; provider fees or key usage outside this route are not covered by the application cap.
