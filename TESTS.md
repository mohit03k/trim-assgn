# Automated tests

Run `npm test`. Current tests live in `src/lib/workload.test.ts`:

| Test                   | Coverage                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| Valid draft round-trip | Every entered field survives JSON persistence.                                                    |
| Malformed storage      | Bad JSON, empty lists, and wrong structures are rejected.                                         |
| Invalid fields         | Negative/fractional values, incorrect types, unknown enums, and invalid percentages are rejected. |
| Draft bounds           | Duplicate IDs and lists over the maximum are rejected.                                            |
| Zero traffic           | No monthly tokens are invented for zero requests.                                                 |
| Multiple workloads     | Monthly totals account for each line’s individual token counts.                                   |

Run the same command for `src/lib/cost-engine.test.ts`:

| Test                        | Coverage                                                                     |
| --------------------------- | ---------------------------------------------------------------------------- |
| Separate token charges      | Monthly input and output costs use their own published rates.                |
| Output-only workload        | Output pricing still applies with no input tokens.                           |
| Zero traffic                | Zero requests cost zero.                                                     |
| Baseline isolation          | Caching and batch opportunity fields do not reduce current list-price spend. |
| Small costs and aggregation | Sub-cent costs survive and totals are summed before rounding.                |
| OpenAI context threshold    | Boundary values and whole-request input/output rates are correct.            |
| Haiku context threshold     | Separate long-prompt rates apply above the threshold.                        |
| Missing prices              | Missing models, unknown models, and provider mismatches stay unpriced.       |
| Partial estimates           | Missing prices cannot produce a complete total.                              |
| Invalid numeric inputs      | Invalid values are rejected before cost arithmetic.                          |
| Older saved drafts          | Unknown IDs survive restoration without receiving an unrelated price.        |
| Catalog coverage            | Six priced providers and unique model entries.                               |
| Catalog arithmetic          | Every catalog price works with both ordinary and long prompts.               |

Run the same command for `src/lib/recommendations.test.ts`:

| Test                          | Coverage                                                                                            |
| ----------------------------- | --------------------------------------------------------------------------------------------------- |
| Lowest-cost model             | Selects an eligible alternative and calculates monthly and annual savings.                          |
| Task-specific tiers           | A focused extraction model is not automatically eligible for balanced chat.                         |
| Frontier requirement          | Lower-tier models cannot bypass a frontier quality requirement.                                     |
| Economy requirement           | Economy models can be chosen when the task and preference allow them.                               |
| Agent floor and unrated tasks | Multi-step agents keep a balanced minimum; unrated tasks are excluded.                              |
| Already-efficient model       | Retains an economical current model with zero claimed savings.                                      |
| Equal-cost options            | Ties favor the current model.                                                                       |
| Quality gap                   | Underqualified cheap models are flagged rather than called efficient.                               |
| Context filtering             | Alternatives must fit the input and output together.                                                |
| Candidate pricing thresholds  | Each alternative uses its own long-prompt prices before ranking.                                    |
| Separate input ceiling        | Current-model input limits are checked independently of total context.                              |
| Output review ceiling         | Recommendations stop outside the reviewed output envelope.                                          |
| Unpriced and invalid inputs   | Unknown models, unsupported prices, and invalid workloads receive no fabricated comparison.         |
| Zero traffic                  | Zero requests cause no savings or unnecessary model switch.                                         |
| Incomplete report             | Unpriced lines and quality gaps prevent a combined savings estimate.                                |
| Lever isolation               | Model-only savings do not include caching or batching opportunities.                                |
| Pure calculation              | Workloads are unchanged and repeated calculations produce the same results.                         |
| Cross-policy invariants       | Every catalog model, task, and quality combination maintains eligibility and accounting identities. |
| Tier coverage                 | Every priced model has a source and a valid placement for each task.                                |

`src/components/recommendation-results.test.tsx` renders the results without a browser:

| Test                     | Coverage                                                    |
| ------------------------ | ----------------------------------------------------------- |
| Complete comparison      | Shows annual/monthly savings, trade-offs, and source links. |
| Incomplete comparison    | Hides combined metrics when a workload has no price.        |
| Quality-gap presentation | Does not describe an underqualified setup as economical.    |

There are **41 tests** in total. Tests for interacting caching/batch/routing levers and the two required AI-output validation tests remain pending until those features are implemented. Static-render tests do not replace checking the page in a browser.
