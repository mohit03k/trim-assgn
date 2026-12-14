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

There are 19 tests in total, including more than five baseline cost-engine tests. Tests for interacting savings levers and the two required AI-output validation tests remain pending until those features are implemented.
