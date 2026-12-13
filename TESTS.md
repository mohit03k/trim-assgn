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

The assignment’s minimum eight tests, including five cost-engine tests and two AI-validation tests, remain pending until those features are implemented.
