import { formatCost } from "@/lib/cost-engine";
import {
  REVIEWED_OUTPUT_LIMIT,
  TIERS_CHECKED_AT,
  tierNames,
} from "@/lib/model-tiers";
import { recommendWorkloads, type Recommendation } from "@/lib/recommendations";
import type { Workload } from "@/lib/workload";

export function RecommendationResults({ lines }: { lines: Workload[] }) {
  const report = recommendWorkloads(lines);
  return (
    <section
      aria-label="Model recommendations"
      className="mt-7 border-t border-emerald-900/15 pt-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold tracking-tight">
          Could a different model do the job?
        </h3>
        <span className="rounded-full border border-emerald-900/15 bg-white px-2.5 py-1 text-[10px] font-medium tracking-wider text-emerald-900 uppercase">
          Model changes only
        </span>
      </div>
      <p className="mt-2 text-xs leading-5 text-stone-600">
        A shortlist based on your task, quality requirement, and request size.
        Test these models on your own prompts before switching; a tier match
        does not guarantee the same results.
      </p>

      {report.complete ? (
        <>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <Metric
              label="Current / month"
              value={formatCost(report.currentNanodollars)}
            />
            <Metric
              label="With model changes / month"
              value={formatCost(report.proposedNanodollars)}
            />
            <Metric
              label="Potential savings / year"
              value={formatCost(report.annualSavings)}
            />
          </div>
          <p className="mt-3 text-sm font-medium text-emerald-900">
            {report.monthlySavings > 0n
              ? `${formatCost(report.monthlySavings)} potential monthly savings from model changes.`
              : "Your current setup is already economical within this shortlist. No model savings found."}
          </p>
          {report.monthlySavings > 0n &&
            report.monthlySavings < 50_000_000_000n && (
              <p className="mt-1 text-xs leading-5 text-stone-600">
                Potential savings are under $50/month. Weigh that against the
                time needed to evaluate and migrate.
              </p>
            )}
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
          />
        ))}
      </div>

      <details className="mt-4 rounded-lg border border-emerald-900/15 bg-white p-4 text-xs">
        <summary className="cursor-pointer font-medium text-stone-700">
          How this shortlist is made
        </summary>
        <div className="mt-3 space-y-2 leading-5 text-stone-600">
          <p>
            Frontier requires tier 3; good enough requires tier 2; cheapest
            requires tier 1. Multi-step agents always require at least tier 2.
            Unrated tasks are excluded. Tiers reflect our conservative
            interpretation of the linked provider documentation, checked{" "}
            {TIERS_CHECKED_AT}.
          </p>
          <p>
            Only reviewed request sizes are compared, with at most{" "}
            {REVIEWED_OUTPUT_LIMIT.toLocaleString("en-US")} billed output
            tokens. This is a comparison limit, not a claim about each model’s
            maximum output. Context limits include input and output; OpenAI
            input limits are checked separately.
          </p>
          <p>
            Eligible models are sorted by monthly list-price cost, including
            long-prompt rates. Equal costs favor the current model, then the
            current provider. A higher-priced option never counts as savings.
          </p>
          <p>
            Token counts are held constant across models. Tokenizers, reasoning
            lengths, prompt changes, migration effort, and provider policies may
            change actual costs or suitability. Caching, batch, routing, and
            committed discounts are not included.
          </p>
        </div>
      </details>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-emerald-900/15 bg-white p-4">
      <p className="text-[11px] leading-4 text-stone-500">{label}</p>
      <p className="mt-2 text-xl font-semibold tracking-tight text-emerald-950 tabular-nums">
        {value}
      </p>
    </div>
  );
}

function LineRecommendation({
  line,
  index,
  result,
}: {
  line: Workload;
  index: number;
  result: Recommendation;
}) {
  return (
    <article className="overflow-hidden rounded-xl border border-stone-200 bg-white">
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-semibold">
            {line.name || `Workload ${index + 1}`}
          </h4>
          <span className="rounded-md bg-stone-100 px-2 py-1 text-[10px] font-medium text-stone-600">
            {result.status === "switch"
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
        <p className="mt-3 text-xs leading-5 text-stone-600">{result.reason}</p>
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
          <table className="w-full text-left text-xs">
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
                  Monthly cost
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
                    {option.isCurrent && (
                      <span className="mt-1 block text-[10px] text-emerald-800">
                        Current model
                      </span>
                    )}
                  </th>
                  <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                    <span className="block font-medium">
                      {formatCost(option.quote.totalNanodollars)}
                    </span>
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
    </article>
  );
}
