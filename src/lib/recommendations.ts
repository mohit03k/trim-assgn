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
import type { Workload } from "./workload";

type PricedQuote = Extract<CostQuote, { status: "priced" }>;
export type ModelOption = {
  quote: PricedQuote;
  profile: ModelProfile;
  tier: TaskTier;
  isCurrent: boolean;
};

export type Recommendation =
  | {
      status: "unavailable";
      reason: string;
      options: [];
      monthlySavings: bigint;
    }
  | {
      status: "switch" | "keep" | "quality-gap";
      reason: string;
      baseline: PricedQuote;
      chosen: ModelOption;
      options: ModelOption[];
      requiredTier: TaskTier;
      monthlySavings: bigint;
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
  const candidates: ModelOption[] = [];
  for (const model of modelCatalog) {
    const profile = profileFor(model);
    if (
      !profile ||
      profile.tiers[line.task] < requiredTier ||
      !fitsProfile(line, profile)
    )
      continue;
    const quote = calculateCurrentCost({
      ...line,
      provider: model.provider,
      model: model.id,
    });
    if (quote.status !== "priced") continue;
    candidates.push({
      quote,
      profile,
      tier: profile.tiers[line.task],
      isCurrent: model.provider === line.provider && model.id === line.model,
    });
  }
  candidates.sort((a, b) => {
    const difference = a.quote.totalNanodollars - b.quote.totalNanodollars;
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
  const monthlySavings =
    baseline.totalNanodollars - chosen.quote.totalNanodollars;
  if (monthlySavings > 0n)
    return {
      status: "switch",
      baseline,
      chosen,
      options,
      requiredTier,
      monthlySavings,
      reason: `${chosen.quote.model.name} is the lowest-cost eligible ${tierNames[chosen.tier].toLowerCase()} option for ${line.task.toLowerCase()} in this catalog.`,
    };
  if (currentProfile.tiers[line.task] < requiredTier)
    return {
      status: "quality-gap",
      baseline,
      chosen,
      options,
      requiredTier,
      monthlySavings: 0n,
      reason:
        "Your current model is below the selected task tier. Eligible options cost the same or more; no savings are claimed.",
    };
  return {
    status: "keep",
    baseline,
    chosen,
    options,
    requiredTier,
    monthlySavings: 0n,
    reason:
      "Your current model is already a lowest-cost eligible option for these requirements in this catalog.",
  };
}

export function recommendWorkloads(lines: Workload[]) {
  const results = lines.map((line) => ({
    id: line.id,
    recommendation: recommendModels(line),
  }));
  const covered = results.flatMap(({ recommendation }) =>
    recommendation.status === "switch" || recommendation.status === "keep"
      ? [recommendation]
      : [],
  );
  const currentNanodollars = covered.reduce(
    (total, result) => total + result.baseline.totalNanodollars,
    0n,
  );
  const proposedNanodollars = covered.reduce(
    (total, result) => total + result.chosen.quote.totalNanodollars,
    0n,
  );
  const monthlySavings = covered.reduce(
    (total, result) => total + result.monthlySavings,
    0n,
  );
  return {
    results,
    coveredCount: covered.length,
    complete: lines.length > 0 && covered.length === lines.length,
    currentNanodollars,
    proposedNanodollars,
    monthlySavings,
    annualSavings: monthlySavings * 12n,
  };
}
