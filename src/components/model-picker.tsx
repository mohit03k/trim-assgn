import { calculateCurrentCost, formatCost } from "@/lib/cost-engine";
import {
  findModel,
  modelsForProvider,
  PRICING_CHECKED_AT,
  ratesForInput,
} from "@/lib/model-catalog";
import type { Workload } from "@/lib/workload";

export function ModelPicker({
  line,
  onChange,
  control,
}: {
  line: Workload;
  onChange: (model: string) => void;
  control: string;
}) {
  const models = modelsForProvider(line.provider);
  const selected = findModel(line.provider, line.model);
  const rates = selected && ratesForInput(selected, line.inputTokens);
  const quote = calculateCurrentCost(line);
  return (
    <div className="space-y-2">
      <label className="field">
        Model
        {models.length ? (
          <select
            className={control}
            required
            value={line.model}
            onChange={(event) => onChange(event.target.value)}
          >
            <option value="" disabled>
              Select a model
            </option>
            {line.model && !selected && (
              <option value={line.model}>
                {line.model} · price unavailable
              </option>
            )}
            {models.map((model) => (
              <option value={model.id} key={model.id}>
                {model.name}
              </option>
            ))}
          </select>
        ) : (
          <input
            className={control}
            required
            maxLength={100}
            placeholder="Your Groq model ID"
            value={line.model}
            onChange={(event) => onChange(event.target.value)}
          />
        )}
      </label>
      {selected && rates ? (
        <div className="text-xs leading-5 text-stone-500">
          <p>
            ${rates.input} input / ${rates.output} output per 1M tokens.
          </p>
          <a
            className="underline decoration-stone-300 underline-offset-2"
            href={selected.source}
            target="_blank"
            rel="noreferrer"
          >
            Official pricing ↗
          </a>
          <span> · checked {PRICING_CHECKED_AT}</span>
          {quote.status === "priced" && quote.longContext && (
            <p className="mt-1 text-amber-800">
              Long-prompt rates apply to the full request.
            </p>
          )}
          {selected.note && (
            <p className="mt-1 text-amber-800">{selected.note}</p>
          )}
          {quote.status === "priced" && (
            <p className="mt-2 font-medium text-emerald-900">
              {formatCost(quote.totalNanodollars)} / month at list price
            </p>
          )}
        </div>
      ) : (
        <p className="text-xs leading-5 text-stone-500">
          {quote.status === "unpriced" ? quote.reason : ""}
          {line.provider === "Groq" && (
            <>
              {" "}
              Llama pricing is sales-only; other Groq model prices are not
              included yet.{" "}
              <a
                className="underline underline-offset-2"
                href="https://console.groq.com/docs/models"
                target="_blank"
                rel="noreferrer"
              >
                Groq pricing ↗
              </a>
            </>
          )}
        </p>
      )}
    </div>
  );
}
