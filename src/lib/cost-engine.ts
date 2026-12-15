import {
  findModel,
  ratesForInput,
  type ModelPrice,
  type TokenRates,
} from "./model-catalog";
import { isWorkload, type Workload } from "./workload";

export type CostQuote =
  | {
      status: "priced";
      model: ModelPrice;
      rates: TokenRates;
      inputNanodollars: bigint;
      outputNanodollars: bigint;
      totalNanodollars: bigint;
      longContext: boolean;
    }
  | { status: "unpriced"; reason: string };

// $1 = 1e9 nanodollars. A $1 / 1M token rate is 1,000 nanodollars
// per token. Integer arithmetic keeps tiny requests and large volumes exact.
export function tokenCost(
  requests: number,
  tokens: number,
  rate: number,
): bigint {
  const nanodollarsPerToken = Math.round(rate * 1000);
  if (
    !Number.isSafeInteger(nanodollarsPerToken) ||
    Math.abs(nanodollarsPerToken / 1000 - rate) > 1e-10
  ) {
    throw new Error("Catalog rate exceeds supported precision");
  }
  return BigInt(requests) * BigInt(tokens) * BigInt(nanodollarsPerToken);
}

export function calculateCurrentCost(line: Workload): CostQuote {
  if (!isWorkload(line))
    return {
      status: "unpriced",
      reason: "Check the workload values before estimating cost.",
    };
  if (!line.model)
    return {
      status: "unpriced",
      reason: "Select a model to estimate this workload.",
    };
  const model = findModel(line.provider, line.model);
  if (!model)
    return {
      status: "unpriced",
      reason:
        "This model has no verified price in the catalog. No rate is assumed.",
    };
  const rates = ratesForInput(model, line.inputTokens);
  const inputNanodollars = tokenCost(
    line.requests,
    line.inputTokens,
    rates.input,
  );
  const outputNanodollars = tokenCost(
    line.requests,
    line.outputTokens,
    rates.output,
  );
  return {
    status: "priced",
    model,
    rates,
    inputNanodollars,
    outputNanodollars,
    totalNanodollars: inputNanodollars + outputNanodollars,
    longContext: Boolean(
      model.longContext &&
        line.inputTokens > model.longContext.aboveInputTokens,
    ),
  };
}

export function calculateCurrentSpend(lines: Workload[]) {
  const quotes = lines.map((line) => ({
    id: line.id,
    quote: calculateCurrentCost(line),
  }));
  const priced = quotes.filter((entry) => entry.quote.status === "priced");
  const subtotalNanodollars = priced.reduce(
    (total, entry) =>
      total +
      (entry.quote.status === "priced" ? entry.quote.totalNanodollars : 0n),
    0n,
  );
  return {
    quotes,
    pricedCount: priced.length,
    complete: lines.length > 0 && priced.length === lines.length,
    subtotalNanodollars,
  };
}

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
export function formatCost(nanodollars: bigint): string {
  if (nanodollars > 0n && nanodollars < 10_000_000n) return "<$0.01";
  return usd.format(Number(nanodollars) / 1e9);
}
