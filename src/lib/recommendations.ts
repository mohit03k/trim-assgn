import { calculateCurrentCost, type CostQuote } from "./cost-engine";
import { modelCatalog } from "./model-catalog";
import {
  fitsProfile,
  minimumTier,
  profileFor,
  REVIEWED_OUTPUT_LIMIT,
  tierNames,
  type ModelProfile,
  type TaskTier,
} from "./model-tiers";
import {
  calculateOptimizedCost,
  type OptimizedQuote,
} from "./optimization-engine";
import type { Workload } from "./workload";

type PricedQuote = Extract<CostQuote, { status: "priced" }>;
export type ModelOption = {
  quote: PricedQuote;
  optimization: OptimizedQuote;
  profile: ModelProfile;
  tier: TaskTier;
  isCurrent: boolean;
  totalNanodollars: bigint;
  committedSavings: bigint;
  routing?: {
    easyRequests: number;
    retainedRequests: number;
    easy: OptimizedQuote;
    retained: OptimizedQuote;
  };
};
export type SavingsContributions = {
  modelChange: bigint;
  routing: bigint;
  committed: bigint;
  caching: bigint;
  batch: bigint;
};
export type Recommendation =
  | {
      status: "unavailable";
      reason: string;
      options: [];
      monthlySavings: bigint;
    }
  | {
      status: "switch" | "optimize" | "keep" | "quality-gap";
      reason: string;
      baseline: PricedQuote;
      chosen: ModelOption;
      options: ModelOption[];
      requiredTier: TaskTier;
      monthlySavings: bigint;
      contributions: SavingsContributions;
    };

function unavailable(reason: string): Recommendation {
  return { status: "unavailable", reason, options: [], monthlySavings: 0n };
}

export function recommendModels(line: Workload): Recommendation {
  const baseline = calculateCurrentCost(line);
  if (baseline.status !== "priced") return unavailable(baseline.reason);
  const currentProfile = profileFor(baseline.model);
  if (!currentProfile)
    return unavailable("The current model has no reviewed task profile yet.");
  if (line.outputTokens > REVIEWED_OUTPUT_LIMIT)
    return unavailable(
      "Recommendations currently cover responses up to 8,192 billed output tokens per request. The cost estimate is still available.",
    );
  if (!fitsProfile(line, currentProfile))
    return unavailable(
      "This request exceeds the current model's reviewed input or context limits. Check token counts before comparing models.",
    );

  const requiredTier = minimumTier(line);
  const routingShare = line.routingShare ?? 0;
  if (
    routingShare > 0 &&
    Math.floor((line.requests * routingShare) / 100) < line.requests &&
    currentProfile.tiers[line.task] < requiredTier
  )
    return unavailable(
      "Routing retains your current model for harder requests, but it does not meet the selected quality tier. Change the current model or turn routing off.",
    );
  const candidates: ModelOption[] = [];
  for (const model of modelCatalog) {
    const profile = profileFor(model);
    if (
      !profile ||
      (profile.tiers[line.task] ?? 0) < requiredTier ||
      !fitsProfile(line, profile)
    )
      continue;
    let optimization = calculateOptimizedCost({
      ...line,
      provider: model.provider,
      model: model.id,
    });
    if (optimization.status !== "priced") continue;
    let routing: ModelOption["routing"];
    const isCurrent =
      model.provider === line.provider && model.id === line.model;
    if (routingShare > 0 && !isCurrent) {
      const easyRequests = Math.floor((line.requests * routingShare) / 100);
      const retainedRequests = line.requests - easyRequests;
      const easy = calculateOptimizedCost({
        ...line,
        provider: model.provider,
        model: model.id,
        requests: easyRequests,
      });
      const retained = calculateOptimizedCost({
        ...line,
        requests: retainedRequests,
      });
      if (easy.status !== "priced" || retained.status !== "priced") continue;
      // A routing candidate must reduce list cost for the moved share.
      if (
        easy.list.totalNanodollars >=
        (line.requests === 0
          ? 0n
          : (baseline.totalNanodollars / BigInt(line.requests)) *
            BigInt(easyRequests))
      )
        continue;
      routing = { easyRequests, retainedRequests, easy, retained };
      optimization = {
        ...easy,
        list: {
          ...easy.list,
          inputNanodollars:
            easy.list.inputNanodollars + retained.list.inputNanodollars,
          outputNanodollars:
            easy.list.outputNanodollars + retained.list.outputNanodollars,
          totalNanodollars:
            easy.list.totalNanodollars + retained.list.totalNanodollars,
        },
        afterCachingNanodollars:
          easy.afterCachingNanodollars + retained.afterCachingNanodollars,
        totalNanodollars: easy.totalNanodollars + retained.totalNanodollars,
        cachingSavings: easy.cachingSavings + retained.cachingSavings,
        batchSavings: easy.batchSavings + retained.batchSavings,
      };
    }
    // Round the discount down, leaving final spend rounded up to a nanodollar.
    const committedSavings = line.committedCapacity
      ? optimization.totalNanodollars / 5n
      : 0n;
    candidates.push({
      quote: optimization.list,
      optimization,
      profile,
      tier: profile.tiers[line.task],
      isCurrent,
      routing,
      committedSavings,
      totalNanodollars: optimization.totalNanodollars - committedSavings,
    });
  }
  candidates.sort((a, b) => {
    const difference = a.totalNanodollars - b.totalNanodollars;
    if (difference !== 0n) return difference < 0n ? -1 : 1;
    if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
    const sameProviderA = a.quote.model.provider === line.provider;
    const sameProviderB = b.quote.model.provider === line.provider;
    if (sameProviderA !== sameProviderB) return sameProviderA ? -1 : 1;
    const keyA = `${a.quote.model.provider}:${a.quote.model.id}`;
    const keyB = `${b.quote.model.provider}:${b.quote.model.id}`;
    return keyA < keyB ? -1 : keyA > keyB ? 1 : 0;
  });
  const options = candidates.slice(0, 3);
  const chosen = options[0];
  if (!chosen)
    return unavailable(
      "No reviewed model fits this task, quality requirement, and request size.",
    );
  const monthlySavings = baseline.totalNanodollars - chosen.totalNanodollars;
  const contributions = {
    modelChange: chosen.routing
      ? 0n
      : baseline.totalNanodollars - chosen.quote.totalNanodollars,
    routing: chosen.routing
      ? baseline.totalNanodollars - chosen.quote.totalNanodollars
      : 0n,
    committed: chosen.committedSavings,
    caching: chosen.optimization.cachingSavings,
    batch: chosen.optimization.batchSavings,
  };
  const common = { baseline, chosen, options, requiredTier, contributions };
  if (monthlySavings > 0n)
    return {
      ...common,
      status: chosen.isCurrent ? "optimize" : "switch",
      monthlySavings,
      reason: chosen.routing
        ? `Route ${chosen.routing.easyRequests.toLocaleString("en-US")} requests to ${chosen.quote.model.name}; keep ${chosen.routing.retainedRequests.toLocaleString("en-US")} on ${baseline.model.name}. This split is your assumption, not measured task success.`
        : chosen.isCurrent
          ? "Keep your current model and apply the selected optimizations shown below."
          : `${chosen.quote.model.name} has the lowest estimated cost among eligible ${tierNames[chosen.tier].toLowerCase()} options for ${line.task.toLowerCase()}, after supported caching and batch pricing.`,
    };
  if (currentProfile.tiers[line.task] < requiredTier)
    return {
      ...common,
      status: "quality-gap",
      monthlySavings: 0n,
      reason:
        "Your current model is below the selected task tier. Eligible options cost the same or more; no savings are claimed.",
    };
  return {
    ...common,
    status: "keep",
    monthlySavings: 0n,
    reason:
      "Your current model is already a lowest-cost eligible option for the selected plan. No additional savings found.",
  };
}

export function recommendWorkloads(lines: Workload[]) {
  const results = lines.map((line) => ({
    id: line.id,
    recommendation: recommendModels(line),
  }));
  const covered = results.flatMap(({ recommendation }) =>
    recommendation.status === "switch" ||
    recommendation.status === "optimize" ||
    recommendation.status === "keep"
      ? [recommendation]
      : [],
  );
  const currentNanodollars = covered.reduce(
    (total, result) => total + result.baseline.totalNanodollars,
    0n,
  );
  const proposedNanodollars = covered.reduce(
    (total, result) => total + result.chosen.totalNanodollars,
    0n,
  );
  const monthlySavings = covered.reduce(
    (total, result) => total + result.monthlySavings,
    0n,
  );
  const contributions = covered.reduce(
    (total, result) => ({
      modelChange: total.modelChange + result.contributions.modelChange,
      routing: total.routing + result.contributions.routing,
      committed: total.committed + result.contributions.committed,
      caching: total.caching + result.contributions.caching,
      batch: total.batch + result.contributions.batch,
    }),
    { modelChange: 0n, routing: 0n, committed: 0n, caching: 0n, batch: 0n },
  );
  return {
    results,
    coveredCount: covered.length,
    complete: lines.length > 0 && covered.length === lines.length,
    currentNanodollars,
    proposedNanodollars,
    monthlySavings,
    annualSavings: monthlySavings * 12n,
    contributions,
  };
}
