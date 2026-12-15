import type { ReportContext } from "@/lib/saved-report";
import { formatCost } from "@/lib/cost-engine";
import {
  REVIEWED_OUTPUT_LIMIT,
  TIERS_CHECKED_AT,
  tierNames,
} from "@/lib/model-tiers";
import { recommendWorkloads, type Recommendation } from "@/lib/recommendations";
import type { Workload } from "@/lib/workload";
import { Accordion } from "./motion";
import { OptimizationDetails, SavingsBreakdown } from "./savings-breakdown";
import { OPTIMIZATION_PRICING_CHECKED_AT } from "@/lib/optimization-pricing";

export function RecommendationResults({
  lines,
  reportSnapshot,
  context,
}: {
  lines: Workload[];
  reportSnapshot?: ReturnType<typeof recommendWorkloads>;
  context?: ReportContext;
}) {
  const report = reportSnapshot ?? recommendWorkloads(lines);
  return (
    <section aria-label="Model recommendations" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-3xl font-bold tracking-[-0.045em] sm:text-4xl">
          A better fit for your bill.
        </h3>
        <span className="rounded-full bg-white px-4 py-2 text-xs font-medium text-ink">
          Your savings plan
        </span>
      </div>
      <p className="max-w-3xl text-sm leading-6 text-body">
        A shortlist based on your task, quality requirement, and request size.
        Test these models on your own prompts before switching; a tier match
        does not guarantee the same results.
      </p>

      {report.complete ? (
        <>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <Metric
              label="Uncached baseline / month"
              value={formatCost(report.currentNanodollars)}
            />
            <Metric
              label="With optimization / month"
              value={formatCost(report.proposedNanodollars)}
            />
            <Metric
              label="Potential savings / year"
              value={formatCost(report.annualSavings)}
              accent
            />
          </div>
          <p className="mt-3 text-sm font-medium text-accent-ink">
            {report.monthlySavings > 0n
              ? `${formatCost(report.monthlySavings)} potential monthly savings from the supported changes.`
              : "Your current setup is already economical under these assumptions. No additional savings found."}
          </p>
          {report.monthlySavings > 0n &&
            report.monthlySavings < 50_000_000_000n && (
              <p className="mt-1 text-xs leading-5 text-stone-600">
                Potential savings are under $50/month. Weigh that against the
                time needed to evaluate and migrate.
              </p>
            )}
          <SavingsBreakdown
            current={report.currentNanodollars}
            contributions={report.contributions}
          />
        </>
      ) : (
        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-950">
          {report.coveredCount} of {lines.length} workloads have a complete
          model comparison. Resolve the notes below before relying on a combined
          savings estimate.
        </p>
      )}

      <div className="mt-5 space-y-4">
        {report.results.map(({ id, recommendation }, index) => (
          <LineRecommendation
            key={id}
            line={lines[index]}
            index={index}
            result={recommendation}
            context={context}
          />
        ))}
      </div>

      <Accordion
        title="How this shortlist is made"
        className="mt-5 rounded-3xl bg-white px-5 text-sm sm:px-7"
      >
        <div className="space-y-3 text-sm leading-6 text-body">
          <p>
            Frontier requires tier 3; good enough requires tier 2; cheapest
            requires tier 1. Multi-step agents always require at least tier 2.
            Unrated tasks are excluded. Tiers reflect our conservative
            interpretation of the linked provider documentation, checked{" "}
            {context?.tiersCheckedAt ?? TIERS_CHECKED_AT}.
          </p>
          <p>
            Only reviewed request sizes are compared, with at most{" "}
            {(
              context?.reviewedOutputLimit ?? REVIEWED_OUTPUT_LIMIT
            ).toLocaleString("en-US")}{" "}
            billed output tokens. This is a comparison limit, not a claim about
            each model’s maximum output. Context limits include input and
            output; OpenAI input limits are checked separately.
          </p>
          <p>
            Eligible models are sorted by final estimated cost after supported
            caching and batch pricing, including long-prompt rates. Equal costs
            favor the current model, then the current provider. A higher-priced
            option never counts as savings.
          </p>
          <p>
            Token counts are held constant across models. Tokenizers, reasoning
            lengths, prompt changes, migration effort, and provider policies may
            change actual costs or suitability. Caching uses the entered
            hit-rate assumption, with an 80% default for older drafts.
            Optimization prices were checked{" "}
            {context?.optimizationsCheckedAt ?? OPTIMIZATION_PRICING_CHECKED_AT}
            . Unknown discounts are skipped. Routing keeps the unselected share
            on your current model and never adds a full-model replacement
            discount. Both legs keep the selected task tier. An optional
            Meterline commitment assumes 20% off the remaining optimized bill;
            this is an illustrative offer, not verified contract pricing.
          </p>
        </div>
      </Accordion>
    </section>
  );
}

function Metric({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`rounded-3xl p-5 sm:p-6 ${accent ? "bg-ink text-primary" : "bg-white text-ink"}`}
    >
      <p
        className={`text-sm leading-5 ${accent ? "text-white/80" : "text-body"}`}
      >
        {label}
      </p>
      <p className="mt-5 text-[clamp(1.8rem,3.4vw,2.75rem)] leading-tight font-semibold tracking-[-0.05em] break-all tabular-nums">
        {value}
      </p>
    </div>
  );
}

function LineRecommendation({
  line,
  index,
  result,
  context,
}: {
  line: Workload;
  index: number;
  result: Recommendation;
  context?: ReportContext;
}) {
  const savedPolicy = (provider: string, model: string) =>
    context ? (context.policies[`${provider}:${model}`] ?? {}) : undefined;
  return (
    <article className="overflow-hidden rounded-3xl bg-white">
      <div className="p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xl font-semibold tracking-tight">
            {line.name || `Workload ${index + 1}`}
          </h4>
          <span
            className={`rounded-full px-3 py-2 text-xs font-medium ${result.status === "switch" ? "bg-accent-soft text-accent-ink" : "bg-canvas-soft text-body"}`}
          >
            {result.status === "switch" || result.status === "optimize"
              ? `Potential: ${formatCost(result.monthlySavings)} / month`
              : result.status === "keep"
                ? "Keep current model"
                : result.status === "quality-gap"
                  ? "Quality requirement needs review"
                  : "Comparison unavailable"}
          </span>
        </div>
        <p className="mt-2 text-xs text-stone-500">
          {line.task} · {line.quality}
        </p>
        <p className="mt-3 text-sm leading-6 text-body">{result.reason}</p>
        {result.status !== "unavailable" && (
          <p className="mt-2 text-xs leading-5 text-stone-500">
            Current: {result.baseline.model.name} ·{" "}
            {formatCost(result.baseline.totalNanodollars)} / month. Minimum task
            tier: {tierNames[result.requiredTier]}.
          </p>
        )}
      </div>

      {result.options.length > 0 && (
        <div className="overflow-x-auto border-t border-stone-100">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">
              Lowest-cost eligible models for{" "}
              {line.name || `workload ${index + 1}`}
            </caption>
            <thead className="bg-stone-50 text-stone-500">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Model / task tier
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Estimated / month
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Trade-off & evidence
                </th>
              </tr>
            </thead>
            <tbody>
              {result.options.map((option) => (
                <tr
                  key={`${option.quote.model.provider}:${option.quote.model.id}`}
                  className="border-t border-stone-100 align-top"
                >
                  <th scope="row" className="min-w-36 px-4 py-3 font-medium">
                    <span className="block">{option.quote.model.name}</span>
                    <span className="mt-1 block font-normal text-stone-500">
                      {option.quote.model.provider} · {tierNames[option.tier]}
                    </span>
                    {option.routing && (
                      <span className="mt-1 block text-[10px] text-body">
                        {option.routing.easyRequests.toLocaleString("en-US")}{" "}
                        requests here +{" "}
                        {option.routing.retainedRequests.toLocaleString(
                          "en-US",
                        )}{" "}
                        on {line.model}
                      </span>
                    )}
                    {option.isCurrent && (
                      <span className="mt-1 block text-[10px] text-accent-ink">
                        Current model
                      </span>
                    )}
                  </th>
                  <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                    <span className="block font-medium">
                      {formatCost(option.totalNanodollars)}
                    </span>
                    <span className="mt-1 block text-[10px] text-body">
                      {[
                        option.optimization.cachingSavings > 0n
                          ? "Caching"
                          : "",
                        option.optimization.batchSavings > 0n ? "Batch" : "",
                        option.routing ? "Routing mix" : "",
                        option.committedSavings > 0n
                          ? "Assumed commitment"
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" + ") || "List price"}
                    </span>
                    {option.totalNanodollars !==
                      option.quote.totalNanodollars && (
                      <span className="mt-1 block text-[10px] text-body">
                        {formatCost(option.quote.totalNanodollars)} list price
                      </span>
                    )}
                    {option.quote.longContext && (
                      <span className="mt-1 block text-[10px] text-amber-800">
                        Long-prompt rates
                      </span>
                    )}
                  </td>
                  <td className="min-w-44 px-4 py-3 leading-5 text-stone-600">
                    <p>{option.profile.tradeoff}</p>
                    {option.quote.model.provider !== line.provider && (
                      <p className="mt-1">Requires a provider change.</p>
                    )}
                    {option.quote.model.note && (
                      <p className="mt-1">{option.quote.model.note}</p>
                    )}
                    <div className="mt-2 flex gap-3">
                      <a
                        className="underline decoration-stone-300 underline-offset-2"
                        href={option.profile.source}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Tier source ↗
                      </a>
                      <a
                        className="underline decoration-stone-300 underline-offset-2"
                        href={option.quote.model.source}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Pricing ↗
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {result.options.length < 3 && (
            <p className="px-4 pb-3 text-xs text-stone-500">
              Only {result.options.length} reviewed options meet these
              requirements.
            </p>
          )}
        </div>
      )}
      {result.status !== "unavailable" && result.status !== "quality-gap" && (
        <>
          {result.chosen.committedSavings > 0n && (
            <p className="border-t border-line px-5 py-4 text-xs leading-5 text-body sm:px-7">
              Before commitment:{" "}
              {formatCost(result.chosen.optimization.totalNanodollars)} / month.
              Assumed Meterline 20% discount:{" "}
              {formatCost(result.chosen.committedSavings)}. Final:{" "}
              {formatCost(result.chosen.totalNanodollars)}. Illustrative terms;
              no commitment is made here.
            </p>
          )}
          {result.chosen.routing ? (
            <>
              <p className="border-t border-line px-5 py-4 text-xs leading-5 text-body sm:px-7">
                Routing assumption:{" "}
                {result.chosen.routing.easyRequests.toLocaleString("en-US")}{" "}
                easy requests on {result.chosen.quote.model.name};{" "}
                {result.chosen.routing.retainedRequests.toLocaleString("en-US")}{" "}
                retained on {result.baseline.model.name}. Token sizes and batch
                shares are held constant; cache pools start cold separately for
                each model. No router overhead, evaluation cost, or fallback
                retries are included.
              </p>
              <p className="px-5 text-xs font-medium sm:px-7">
                Routed share · {result.chosen.quote.model.name}
              </p>
              <OptimizationDetails
                optimization={result.chosen.routing.easy}
                policy={savedPolicy(
                  result.chosen.quote.model.provider,
                  result.chosen.quote.model.id,
                )}
              />
              <p className="px-5 py-3 text-xs font-medium sm:px-7">
                Retained share · {result.baseline.model.name}
              </p>
              <OptimizationDetails
                optimization={result.chosen.routing.retained}
                policy={savedPolicy(
                  result.baseline.model.provider,
                  result.baseline.model.id,
                )}
              />
            </>
          ) : (
            <OptimizationDetails
              optimization={result.chosen.optimization}
              policy={savedPolicy(
                result.chosen.quote.model.provider,
                result.chosen.quote.model.id,
              )}
            />
          )}
        </>
      )}
    </article>
  );
}
