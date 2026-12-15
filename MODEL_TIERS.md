# Model tiers

Reviewed **2026-12-14**. The policy lives in `src/lib/model-tiers.ts`. Prices are documented separately in [PRICING_SOURCES.md](PRICING_SOURCES.md).

These are Trim's task-specific shortlisting rules, informed by provider documentation. They are not measured quality scores or a claim that two models produce equivalent results. Provider claims are not normalized across providers. Validate candidates on representative prompts, including difficult examples, before migrating.

## Tier definitions

| Tier         | Meaning in this tool                                                                                                        |
| ------------ | --------------------------------------------------------------------------------------------------------------------------- |
| 3 — Frontier | A high-capability reasoning option supported by the linked provider's positioning.                                          |
| 2 — Balanced | A general-purpose option, or a focused model for a task explicitly emphasized by its provider.                              |
| 1 — Economy  | A candidate for bounded, routine work where the user accepts more evaluation risk.                                          |
| 0 — Unrated  | Insufficient evidence for this policy to shortlist the model for this task. This does not mean the model cannot perform it. |

Quality requirements map to minimum tiers: frontier → 3, good enough → 2, cheapest → 1. Multi-step agents always require at least tier 2 because small errors compound across steps. That floor is a product judgment, not a benchmark result.

## Task matrix

Every cell below is an authored judgment based on the source in its row and the rationale below. A source documents relevant capabilities or provider positioning; it does not publish these numeric tiers.

| Provider / model              | Chat | Classification / extraction | Summarisation | Code | RAG / Q&A | Agents | Evidence                                                                       |
| ----------------------------- | ---: | --------------------------: | ------------: | ---: | --------: | -----: | ------------------------------------------------------------------------------ |
| OpenAI / GPT-6.3 Astra        |    3 |                           3 |             3 |    3 |         3 |      3 | [Model docs](https://developers.openai.com/api/docs/models/gpt-6.3-astra)      |
| OpenAI / GPT-6.2 Sol          |    2 |                           2 |             2 |    2 |         2 |      2 | [Model docs](https://developers.openai.com/api/docs/models/gpt-6.2-sol)        |
| OpenAI / GPT-6 Luna           |    1 |                           2 |             1 |    1 |         1 |      0 | [Model docs](https://developers.openai.com/api/docs/models/gpt-6-luna)         |
| Anthropic / Claude Fable 5.2  |    3 |                           3 |             3 |    3 |         3 |      3 | [Model docs](https://platform.claude.com/docs/en/models/fable-5-2/overview)    |
| Anthropic / Claude Opus 5.5   |    3 |                           3 |             3 |    3 |         3 |      3 | [Model docs](https://platform.claude.com/docs/en/models/opus-5-5/overview)     |
| Anthropic / Claude Sonnet 5.5 |    2 |                           2 |             2 |    2 |         2 |      2 | [Model docs](https://platform.claude.com/docs/en/models/sonnet-5-5/overview)   |
| Anthropic / Claude Haiku 5.5  |    1 |                           2 |             1 |    1 |         1 |      0 | [Model docs](https://platform.claude.com/docs/en/models/haiku-5-5/overview)    |
| Google / Gemini 4 Carbon      |    3 |                           3 |             3 |    3 |         3 |      3 | [Model docs](https://aistudio.google.com/docs/models/gemini-4-carbon)          |
| Google / Gemini 4 Neon        |    3 |                           3 |             3 |    3 |         3 |      3 | [Model docs](https://aistudio.google.com/docs/models/gemini-4-neon)            |
| Google / Gemini 4 Hydrogen    |    2 |                           2 |             2 |    2 |         2 |      2 | [Model docs](https://aistudio.google.com/docs/models/gemini-4-hydrogen)        |
| Mistral / Mistral Large 4     |    2 |                           2 |             2 |    2 |         2 |      2 | [Model docs](https://docs.mistral.ai/models/mistral-large-4-0)                 |
| Mistral / Mistral Small 4     |    1 |                           2 |             1 |    1 |         1 |      1 | [Model docs](https://docs.mistral.ai/models/mistral-small-4-0-26-03)           |
| Mistral / Ministral 3 · 3B    |    1 |                           1 |             1 |    0 |         0 |      0 | [Model docs](https://docs.mistral.ai/models/ministral-3-3b-25-12)              |
| DeepSeek / V4 Pro             |    2 |                           2 |             2 |    2 |         2 |      2 | [Model capabilities](https://api-docs.deepseek.com/quick_start/pricing/)       |
| DeepSeek / V4.1 Flash         |    2 |                           2 |             2 |    2 |         2 |      2 | [Current-version benchmarks and notes](https://api-docs.deepseek.com/updates/) |
| Together / Qwen4 Max          |    2 |                           2 |             2 |    2 |         2 |      2 | [Hosted-model docs](https://www.together.ai/models/qwen4-max)                  |
| Together / Qwen3.7 Plus       |    2 |                           2 |             2 |    2 |         2 |      2 | [Hosted-model docs](https://www.together.ai/models/qwen37-plus)                |
| Together / Qwen3.5 · 9B       |    1 |                           2 |             1 |    1 |         1 |      1 | [Hosted-model docs and benchmarks](https://www.together.ai/models/qwen3-5-9b)  |

## Rationale and judgment

- **OpenAI:** Astra's demanding coding/research positioning supports the frontier group; Sol's everyday coding/agent role supports balanced. Luna's focused, high-volume role supports a classification/extraction shortlist. Its other routine-task placements are conservative extrapolations; multi-step agents remain unrated.
- **Anthropic:** Fable's demanding reasoning and Opus's long-running coding/knowledge positioning support frontier candidates. Sonnet is the balanced option. Haiku's explicit classification/extraction focus supports tier 2 there; other routine tasks remain tier 1 and complex agents are unrated. Same-tier Fable and Opus entries do not imply equal capability on hard tasks.
- **Google:** Carbon's demanding reasoning and Neon's documented frontier positioning support tier 3. Hydrogen's everyday coding/agent focus supports tier 2 across general tasks. These placements extrapolate to chat, extraction, summaries, and RAG; no claim of a measured RAG score is made.
- **Mistral Large:** Instruction, reasoning, agents, structured output, and document Q&A support balanced shortlisting. We do not equate a provider flagship or an open-weight leadership claim with cross-provider frontier quality.
- **Mistral Small:** Documented reasoning, coding, and structured output support routine work; extraction receives tier 2. Other placements stay at 1 pending workload evals, so its agent support does not bypass the agent tier floor.
- **Ministral:** Its compact edge focus, chat, and structured output support tier 1 routine tasks. Code, RAG, and agents remain unrated because capability flags alone do not establish the quality needed here.
- **DeepSeek:** Pro's thinking/tool/JSON capabilities and Flash's current-version coding/agent evidence support balanced shortlisting. The Flash update reports coding-agent benchmarks, but they depend on its harness and do not establish a normalized frontier ranking. Chat, summaries, and extraction remain authored general-task extrapolations.
- **Qwen4 Max:** The hosted provider documents reasoning and agent capabilities. Family flagship status alone does not justify tier 3 across providers, so it stays balanced.
- **Qwen3.7 Plus:** Documented coding, reasoning, structured output, and planning support a balanced general-task shortlist. Validate retrieval faithfulness and tool behavior separately.
- **Qwen3.5 9B:** The hosted page reports coding and tool-use benchmarks. Its smaller-model role supports routine work and a focused extraction shortlist. Harder tasks stay tier 1, excluding it from balanced code/RAG and multi-step-agent recommendations.

The tier numbers are intentionally coarse. The same task label can hide very different difficulty levels. Users with a strict existing acceptance threshold should keep frontier selected and still run their own evaluation. Add independent, comparable benchmark evidence as it becomes available; do not invent scores to fill gaps.

## Request-size policy

Eligibility checks both input size and input + billed output tokens against a conservative reviewed context budget:

| Models                         | Reviewed context budget |    Separate input ceiling | Source                                                                                |
| ------------------------------ | ----------------------: | ------------------------: | ------------------------------------------------------------------------------------- |
| OpenAI catalog models          |               1,000,000 | 922,000 for Astra and Sol | Individual model docs above; budgets are below the published 1,050,000-token context. |
| Anthropic catalog models       |               1,000,000 |            Context budget | Model comparison above.                                                               |
| Google catalog models          |               1,000,000 |            Context budget | Individual model docs above.                                                          |
| Mistral Large 4                |               1,000,000 |            Context budget | Large model docs above.                                                               |
| Mistral Small 4 / Ministral 3B |                 256,000 |            Context budget | Individual model docs above.                                                          |
| DeepSeek catalog models        |               1,000,000 |            Context budget | [API model details](https://api-docs.deepseek.com/quick_start/pricing/).              |
| Qwen4 Max / Qwen3.7 Plus       |               1,000,000 |            Context budget | Individual hosted-model docs above.                                                   |
| Qwen3.5 9B                     |                 262,144 |            Context budget | Hosted-model docs above.                                                              |

Recommendations currently cover up to **8,192 billed output tokens per request**. This is a product review ceiling, not a statement of each model's maximum output. Longer generations still receive a cost estimate but are withheld from recommendations pending a fuller output-limit review. Review these budgets before widening coverage.

## Ranking and savings

1. Require a valid, priced baseline and a reviewed current-model profile.
2. Withhold recommendations if the entered request is outside the current model's reviewed size budget.
3. Filter candidates by task tier, quality requirement, and reviewed size budgets.
4. Recalculate each candidate's full monthly cost using its own rates and prompt-length thresholds, then apply supported caching and batch plans as documented in [OPTIMIZATION_LOGIC.md](OPTIMIZATION_LOGIC.md).
5. Sort by cost. Prefer the current model on ties, then the current provider, then a stable provider/model ID ordering.
6. Show at most three eligible options, ranked by final estimated cost. Retain the current model when it is already cheapest; it can still receive caching or batch suggestions.
7. Claim savings only for a strictly cheaper eligible alternative. If the current model misses the quality tier and eligible alternatives cost the same or more, flag a quality gap rather than claiming efficiency.

Annual savings equal monthly savings × 12. A combined estimate is displayed only if every line has a priced, compatible comparison without a quality gap. Incomplete lines never become zero-cost workloads. Model changes, routing, caching, batch, and commitment contributions reconcile to the same final cost; only changes used by the selected plan receive credit. Routing is an alternative to a full replacement: both legs must meet the selected task tier and context requirements. A cheaper easy-share model is not treated as proof of task success. The optional Meterline commitment is an illustrative 20% discount on remaining optimized spend, not a verified provider offer.

Cross-provider comparisons hold token counts constant. Different tokenizers, reasoning output lengths, prompts, provider terms, and migration work can change real costs and suitability. The app leaves the original workloads untouched; a recommendation does not migrate anything.
