import { formatCost } from "@/lib/cost-engine";
import type { OptimizedQuote } from "@/lib/optimization-engine";
import type { OptimizationPolicy } from "@/lib/optimization-pricing";
import { optimizationPolicyFor } from "@/lib/optimization-pricing";
import type { SavingsContributions } from "@/lib/recommendations";
import { Accordion } from "./motion";

const count = new Intl.NumberFormat("en-US");
const absolute = (value: bigint) => (value < 0n ? -value : value);

export function SavingsBreakdown({
  current,
  contributions,
}: {
  current: bigint;
  contributions: SavingsContributions;
}) {
  const bars = [
    {
      name: "Routing split",
      amount: contributions.routing,
      color: "bg-ink/40",
    },
    {
      name: "Model change",
      amount: contributions.modelChange,
      color: "bg-primary",
    },
    {
      name: "Prompt caching",
      amount: contributions.caching,
      color: "bg-ink/65",
    },
    {
      name: "Batch pricing",
      amount: contributions.batch,
      color: "bg-accent-ink",
    },
    {
      name: "Committed capacity (assumed 20%)",
      amount: contributions.committed,
      color: "bg-primary/70",
    },
  ];
  const largest = bars.reduce(
    (max, bar) => (absolute(bar.amount) > max ? absolute(bar.amount) : max),
    0n,
  );
  const modelCost = current - contributions.modelChange - contributions.routing;
  const cacheCost = modelCost - contributions.caching;
  const batchCost = cacheCost - contributions.batch;
  const finalCost = batchCost - contributions.committed;
  return (
    <figure
      aria-label="Savings by optimization"
      className="rounded-3xl bg-white p-5 sm:p-7"
    >
      <figcaption className="text-lg font-semibold tracking-tight">
        Where the savings come from
      </figcaption>
      <p className="mt-2 text-xs leading-5 text-body">
        Each step uses the selected models’ prices. Cache writes are included;
        batch savings only apply to the delayed share.
      </p>
      <div className="mt-5 space-y-4">
        {bars.map((bar) => (
          <div key={bar.name}>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium">{bar.name}</span>
              <span className="tabular-nums">
                {bar.amount < 0n ? "Adds " : "Saves "}
                {formatCost(absolute(bar.amount))} / month
              </span>
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-canvas-soft"
              aria-hidden="true"
            >
              <div
                className={`h-full rounded-full ${bar.color}`}
                style={{
                  width: `${largest === 0n ? 0 : Number((absolute(bar.amount) * 10000n) / largest) / 100}%`,
                }}
              />
            </div>
          </div>
        ))}
      </div>
      {contributions.modelChange < 0n && (
        <p className="mt-4 text-xs leading-5 text-body">
          The selected models cost more at list price, but their supported
          caching and batch rates reduce the final estimate. The extra list cost
          is shown rather than hidden.
        </p>
      )}
      <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-5 sm:grid-cols-4">
        {[
          ["Current list price", current],
          ["Selected models", modelCost],
          ["After caching", cacheCost],
          ["After batch", batchCost],
          ["Final estimate", finalCost],
        ].map(([label, value]) => (
          <div key={String(label)}>
            <dt className="text-xs text-body">{String(label)}</dt>
            <dd className="mt-1 text-sm font-semibold tabular-nums">
              {formatCost(value as bigint)}
            </dd>
          </div>
        ))}
      </dl>
    </figure>
  );
}

export function OptimizationDetails({
  optimization,
  policy: savedPolicy,
}: {
  optimization: OptimizedQuote;
  policy?: OptimizationPolicy;
}) {
  const policy = savedPolicy ?? optimizationPolicyFor(optimization.list.model);
  const cacheRates =
    optimization.list.longContext && policy.cache?.longRates
      ? policy.cache.longRates
      : policy.cache?.rates;
  return (
    <Accordion
      title="Calculation & assumptions"
      className="border-t border-line px-5 text-sm sm:px-7"
    >
      <dl className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-3">
        {[
          [
            "Eligible prefix / request",
            `${count.format(optimization.eligiblePrefixTokens)} tokens`,
          ],
          ["Assumed cache hit rate", `${optimization.cacheHitRate}%`],
          [
            "Estimated cache-hit requests",
            count.format(optimization.cacheHits),
          ],
          ["Cache-write/miss requests", count.format(optimization.cacheWrites)],
          [
            "Requests that can wait",
            count.format(optimization.eligibleBatchRequests),
          ],
          [
            "Requests using batch pricing",
            count.format(optimization.batchedRequests),
          ],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-body">{label}</dt>
            <dd className="mt-1 font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-5 text-xs leading-5 text-body">
        One shared prefix per workload is assumed. Real-time and delayed traffic
        are treated as separate cold-start pools. The requested hit rate is
        capped to leave cold misses; repeated input is not automatically a cache
        hit.
      </p>
      {cacheRates && (
        <p className="mt-3 text-xs leading-5 text-body">
          Selected model cache rates: ${cacheRates.read} / 1M read tokens; $
          {cacheRates.write} / 1M write/miss tokens. Write tokens replace the
          normal input charge for that prefix, rather than adding a second
          charge.
        </p>
      )}
      {optimization.notes.length > 0 && (
        <ul className="mt-3 list-disc space-y-2 pl-4 text-xs leading-5 text-body">
          {optimization.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex flex-wrap gap-4 text-xs">
        {policy.cache && (
          <a
            href={policy.cache.source}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            Caching source ↗
          </a>
        )}
        {policy.batch && (
          <a
            href={policy.batch.source}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            Batch source ↗
          </a>
        )}
      </div>
    </Accordion>
  );
}
