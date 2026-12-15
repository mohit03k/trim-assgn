import { Layers3, SlidersHorizontal, Trash2 } from "lucide-react";
import type { RefObject } from "react";
import {
  DEFAULT_CACHE_HIT_RATE,
  providers,
  qualities,
  tasks,
  type Workload,
} from "@/lib/workload";
import { ModelPicker } from "./model-picker";
import { Accordion } from "./motion";

export const control =
  "form-control h-12 w-full rounded-xl border border-[#8e8174] bg-white px-4 text-[15px] text-ink outline-none focus:border-ink focus:ring-2 focus:ring-ink/15";

export function WorkloadEditor({
  line,
  index,
  onChange,
  onRemove,
  canRemove,
  cardRef,
}: {
  line: Workload;
  index: number;
  onChange: (patch: Partial<Workload>) => void;
  onRemove: () => void;
  canRemove: boolean;
  cardRef?: RefObject<HTMLFieldSetElement | null>;
}) {
  return (
    <fieldset ref={cardRef} className="min-w-0 rounded-3xl bg-white p-5 sm:p-7">
      <legend className="sr-only">Workload {index + 1}</legend>
      <div className="mb-7 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-canvas-soft">
            <Layers3 size={20} strokeWidth={1.5} />
          </span>
          <div className="min-w-0">
            <p className="eyebrow">
              Workload {String(index + 1).padStart(2, "0")}
            </p>
            <h3 className="mt-1 truncate text-lg font-semibold tracking-tight">
              {line.name || "Something you run on AI"}
            </h3>
          </div>
        </div>
        <button
          type="button"
          disabled={!canRemove}
          onClick={onRemove}
          aria-label={`Remove workload ${index + 1}`}
          className="pressable flex size-11 shrink-0 items-center justify-center rounded-full border border-line text-body disabled:cursor-not-allowed disabled:opacity-30"
        >
          <Trash2 size={17} />
        </button>
      </div>
      <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
        <label className="field sm:col-span-2">
          <span className="flex items-center justify-between">
            Give it a name{" "}
            <span className="text-xs font-normal text-body">Optional</span>
          </span>
          <input
            className={control}
            maxLength={80}
            placeholder="e.g. Customer support assistant"
            value={line.name}
            onChange={(event) => onChange({ name: event.target.value })}
          />
        </label>
        <label className="field">
          Provider
          <select
            className={control}
            value={line.provider}
            onChange={(event) =>
              onChange({
                provider: event.target.value as Workload["provider"],
                model: "",
              })
            }
          >
            {providers.map((provider) => (
              <option key={provider}>{provider}</option>
            ))}
          </select>
        </label>
        <ModelPicker
          line={line}
          control={control}
          onChange={(model) => onChange({ model })}
        />
        <label className="field sm:col-span-2">
          What does it do?
          <select
            className={control}
            value={line.task}
            onChange={(event) =>
              onChange({ task: event.target.value as Workload["task"] })
            }
          >
            {tasks.map((task) => (
              <option key={task}>{task}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="mt-7 border-t border-line pt-6">
        <p className="mb-4 text-sm font-semibold">A little about your usage</p>
        <div className="grid gap-4 sm:grid-cols-3">
          {(
            [
              ["requests", "Requests / month", 1e9],
              ["inputTokens", "Input tokens / request", 1e7],
              ["outputTokens", "Output tokens / request", 1e7],
            ] as const
          ).map(([key, label, max]) => (
            <label key={key} className="field text-xs!">
              {label}
              <input
                className={`${control} tabular-nums`}
                type="number"
                inputMode="numeric"
                required
                min={0}
                max={max}
                step={1}
                value={line[key]}
                onChange={(event) => {
                  if (
                    event.target.value === "" ||
                    (Number.isSafeInteger(Number(event.target.value)) &&
                      Number(event.target.value) >= 0 &&
                      Number(event.target.value) <= max)
                  )
                    onChange({ [key]: Number(event.target.value) });
                }}
              />
            </label>
          ))}
        </div>
      </div>
      <label className="field mt-6">
        How much quality do you need?
        <select
          className={control}
          value={line.quality}
          onChange={(event) =>
            onChange({ quality: event.target.value as Workload["quality"] })
          }
        >
          {qualities.map((quality) => (
            <option key={quality}>{quality}</option>
          ))}
        </select>
      </label>
      <Accordion
        className="mt-6 border-t border-line pt-1 text-sm"
        title={
          <span className="flex items-center gap-2">
            <SlidersHorizontal size={17} /> Savings assumptions
          </span>
        }
      >
        <p className="mb-5 text-xs leading-5 text-body">
          Estimate how often input can be reused and how much traffic can wait.
          Cache hits are an assumption, not a guarantee.
        </p>
        <div className="space-y-5">
          <Range
            label="Repeated input prefix"
            value={line.repeatedPrefix}
            description="Input shared across requests, such as a system prompt."
            onChange={(value) => onChange({ repeatedPrefix: value })}
          />
          <Range
            label="Expected cache hit rate"
            value={line.cacheHitRate ?? DEFAULT_CACHE_HIT_RATE}
            description="Share of requests expected to reuse the repeated prefix. Defaults to 80%; lower this for infrequent requests or changing prompts. Cold writes are still counted."
            onChange={(value) => onChange({ cacheHitRate: value })}
          />
          <Range
            label="Requests that can wait"
            value={line.batchShare}
            description="Traffic that can wait up to 24 hours for a response."
            onChange={(value) => onChange({ batchShare: value })}
          />
          <Range
            label="Requests to route to a cheaper model"
            value={line.routingShare ?? 0}
            description="Optional split: move this assumed easy share and keep the rest on your current model. Both must meet your quality tier. At 0%, compare full model replacements. Validate the split on real prompts."
            onChange={(value) => onChange({ routingShare: value })}
          />
          <label className="flex items-start gap-3 rounded-xl bg-canvas-soft p-4">
            <input
              type="checkbox"
              className="mt-1 size-5 shrink-0 accent-ink"
              checked={line.committedCapacity ?? false}
              onChange={(event) =>
                onChange({ committedCapacity: event.target.checked })
              }
            />
            <span>
              <span className="block text-sm font-medium">
                Include assumed 20% committed-capacity discount
              </span>
              <span className="mt-1 block text-xs leading-5 text-body">
                Illustrative Meterline offer from the assignment, not a provider
                quote. Applies to the remaining bill after caching and batch.
                Actual terms and minimum commitment are unknown.
              </span>
            </span>
          </label>
        </div>
      </Accordion>
    </fieldset>
  );
}

function Range({
  label,
  value,
  description,
  onChange,
}: {
  label: string;
  value: number;
  description: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between gap-3 text-sm font-medium">
        <span>{label}</span>
        <span className="rounded-full bg-canvas-soft px-3 py-1 text-xs tabular-nums">
          {value}%
        </span>
      </span>
      <input
        className="mt-3 h-6 w-full cursor-pointer accent-[#3c2817]"
        type="range"
        min={0}
        max={100}
        step={1}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <span className="mt-1 block text-xs leading-5 text-body">
        {description}
      </span>
    </label>
  );
}
