"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, LoaderCircle, WandSparkles } from "lucide-react";
import { modelCatalog } from "@/lib/model-catalog";
import {
  intakeFields,
  intakeFieldLabels,
  intakeResultSchema,
  MAX_INTAKE_CHARACTERS,
  missingIntakeFields,
  reviewedIntakeToWorkloads,
  type IntakeField,
  type IntakeLine,
  type IntakeResult,
} from "@/lib/intake";
import { providers, qualities, tasks, type Workload } from "@/lib/workload";
import { Accordion } from "./motion";
import { control } from "./workload-editor";

const defaults: Partial<Record<IntakeField, string>> = {
  name: "Optional",
  repeatedPrefix: "0% (default)",
  batchShare: "0% (default)",
  routingShare: "0% (off by default)",
  cacheHitRate: "80% (default)",
  committedCapacity: "Off by default",
};
const numeric = new Set<IntakeField>([
  "requests",
  "inputTokens",
  "outputTokens",
  "repeatedPrefix",
  "cacheHitRate",
  "batchShare",
  "routingShare",
]);
const optionsFor = (key: IntakeField): readonly string[] | undefined =>
  key === "provider"
    ? providers
    : key === "task"
      ? tasks
      : key === "quality"
        ? qualities
        : undefined;

export function PlainEnglishIntake({
  onApply,
}: {
  onApply: (lines: Workload[]) => void;
}) {
  const [description, setDescription] = useState("");
  const [result, setResult] = useState<IntakeResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [edited, setEdited] = useState<Set<string>>(new Set());
  const pending = useRef<AbortController | null>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  useEffect(() => () => pending.current?.abort(), []);
  const hasResult = result !== null;
  useEffect(() => {
    if (hasResult) reviewHeading.current?.focus();
  }, [hasResult]);

  async function extract(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (description.trim().length < 20) {
      setError(
        "Add a little more detail—at least 20 characters. The manual form is below.",
      );
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description }),
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(25_000),
        ]),
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(
          typeof body.error === "string"
            ? body.error
            : "AI intake is unavailable. Fill in the form manually below.",
        );
      const parsed = intakeResultSchema.safeParse(body);
      if (!parsed.success)
        throw new Error(
          "AI returned fields we could not validate. Your draft is unchanged; use the manual form below.",
        );
      if (controller.signal.aborted) return;
      setEdited(new Set());
      setResult(parsed.data);
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(
          failure instanceof Error &&
            !["TimeoutError", "TypeError"].includes(failure.name)
            ? failure.message
            : "AI intake could not finish. Your draft is unchanged; use the manual form below.",
        );
      }
    } finally {
      if (pending.current === controller) {
        setBusy(false);
        pending.current = null;
      }
    }
  }

  function change(index: number, key: IntakeField, value: string) {
    const next =
      value === ""
        ? null
        : key === "committedCapacity"
          ? value === "true"
          : numeric.has(key)
            ? Number(value)
            : value;
    setResult(
      (current) =>
        current && {
          workloads: current.workloads.map((line, i) =>
            i !== index
              ? line
              : {
                  ...line,
                  [key]: next,
                  ...(key === "provider" ? { model: null } : {}),
                  inferredFields: line.inferredFields.filter(
                    (field) =>
                      field !== key &&
                      !(key === "provider" && field === "model"),
                  ),
                },
          ),
        },
    );
    setEdited((current) => new Set([...current, `${index}:${key}`]));
    setError("");
  }

  function renderField(line: IntakeLine, index: number, key: IntakeField) {
    const options = optionsFor(key);
    const source = edited.has(`${index}:${key}`)
      ? "Edited"
      : line.inferredFields.includes(key)
        ? "Inferred"
        : line[key] === null
          ? defaults[key]
            ? "Default"
            : "Missing"
          : "Extracted";
    const value = line[key] === null ? "" : String(line[key]);
    return (
      <label
        key={key}
        className={`field ${key === "name" || key === "model" ? "sm:col-span-2" : ""}`}
      >
        <span className="flex flex-wrap items-center justify-between gap-2 text-xs">
          {intakeFieldLabels[key]}
          <span
            className={`rounded-full px-2 py-1 text-[10px] font-medium ${source === "Inferred" || source === "Missing" ? "bg-accent-soft text-accent-ink" : "bg-canvas-soft text-body"}`}
          >
            {source}
          </span>
        </span>
        {options ? (
          <select
            className={control}
            value={value}
            required
            onChange={(event) => change(index, key, event.target.value)}
          >
            <option value="">
              Choose {intakeFieldLabels[key].toLowerCase()}
            </option>
            {options.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        ) : key === "committedCapacity" ? (
          <select
            className={control}
            value={value}
            onChange={(event) => change(index, key, event.target.value)}
          >
            <option value="">Off by default</option>
            <option value="false">Do not include</option>
            <option value="true">Include assumed 20%</option>
          </select>
        ) : (
          <>
            <input
              className={control}
              type={numeric.has(key) ? "number" : "text"}
              value={value}
              min={numeric.has(key) ? 0 : undefined}
              max={
                key === "requests"
                  ? 1e9
                  : key === "inputTokens" || key === "outputTokens"
                    ? 1e7
                    : numeric.has(key)
                      ? 100
                      : undefined
              }
              step={numeric.has(key) ? 1 : undefined}
              maxLength={
                key === "name" ? 80 : key === "model" ? 100 : undefined
              }
              required={!defaults[key]}
              placeholder={defaults[key] ?? "Not provided"}
              list={key === "model" ? `${id}-models-${index}` : undefined}
              onChange={(event) => change(index, key, event.target.value)}
            />
            {key === "model" && (
              <datalist id={`${id}-models-${index}`}>
                {modelCatalog
                  .filter((model) => model.provider === line.provider)
                  .map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.name}
                    </option>
                  ))}
              </datalist>
            )}
          </>
        )}
      </label>
    );
  }

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="mb-5 rounded-3xl border border-line bg-white p-5 sm:p-7"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-ink">
          <WandSparkles size={18} aria-hidden="true" />
        </span>
        <div>
          <h3
            id={`${id}-title`}
            className="text-lg font-semibold tracking-tight"
          >
            Start with your own words.
          </h3>
          <p className="mt-1 text-sm leading-6 text-body">
            Describe what you run. We’ll pull out the details for you to check.
          </p>
        </div>
      </div>
      {!result ? (
        <form onSubmit={extract} className="mt-5">
          <label htmlFor={`${id}-description`} className="text-xs font-medium">
            Your workload
          </label>
          <textarea
            ref={descriptionRef}
            id={`${id}-description`}
            rows={4}
            maxLength={MAX_INTAKE_CHARACTERS}
            minLength={20}
            required
            disabled={busy}
            aria-describedby={`${id}-hint ${id}-privacy`}
            className="form-control mt-2 w-full resize-y rounded-xl border border-[#8e8174] bg-white p-4 text-[15px] leading-6 outline-none focus:border-ink focus:ring-2 focus:ring-ink/15 disabled:opacity-60"
            placeholder="We run 50,000 support chats a month on GPT-6.3 Astra, around 2,000 input and 300 output tokens each. Good enough is fine."
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              setError("");
            }}
          />
          <div
            id={`${id}-hint`}
            className="mt-2 flex justify-between gap-3 text-xs text-body"
          >
            <span>Up to 5 workloads. Unknown numbers stay blank.</span>
            <span className="shrink-0 tabular-nums">
              {description.length.toLocaleString()} / 4,000
            </span>
          </div>
          <p id={`${id}-privacy`} className="mt-3 text-xs leading-5 text-body">
            Using AI sends this description to Groq. Leave out secrets and
            customer data. You can also use the manual form below.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={busy}
              className="pressable inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {busy ? (
                <>
                  <LoaderCircle
                    size={17}
                    className="motion-safe:animate-spin"
                    aria-hidden="true"
                  />{" "}
                  Reading your description…
                </>
              ) : (
                <>
                  Extract workload details{" "}
                  <ArrowRight size={17} aria-hidden="true" />
                </>
              )}
            </button>
            {busy && (
              <button
                type="button"
                className="pressable min-h-11 rounded-full px-4 text-sm font-medium underline underline-offset-4"
                onClick={() => {
                  pending.current?.abort();
                  setBusy(false);
                  setMessage("Cancelled. Your draft is unchanged.");
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      ) : (
        <form
          className="mt-6"
          onSubmit={(event) => {
            event.preventDefault();
            const lines = reviewedIntakeToWorkloads(result);
            if (!lines) {
              setError(
                "Fill in the missing fields and use whole numbers within the displayed limits before applying.",
              );
              return;
            }
            onApply(lines);
            setResult(null);
            setDescription("");
            setMessage(
              "Reviewed workloads applied. You can edit them below before comparing.",
            );
          }}
        >
          <h4
            ref={reviewHeading}
            tabIndex={-1}
            className="text-base font-semibold outline-none"
          >
            Check the details before we calculate.
          </h4>
          <p className="mt-2 text-xs leading-5 text-body">
            All fields came from AI and need review. Inferred values are
            highlighted. Fill in missing usage and quality details; no costs
            have been calculated from these fields yet.
          </p>
          <div className="mt-5 space-y-6">
            {result.workloads.map((line, index) => (
              <fieldset
                key={index}
                className="min-w-0 border-t border-line pt-5"
              >
                <legend className="pr-3 text-sm font-semibold">
                  Workload {index + 1}
                </legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  {intakeFields
                    .slice(0, 8)
                    .map((key) => renderField(line, index, key))}
                </div>
                <Accordion
                  title="Review savings assumptions"
                  className="mt-4 border-t border-line text-sm"
                  defaultOpen={intakeFields
                    .slice(8)
                    .some((key) => line[key] !== null)}
                >
                  <p className="mb-4 text-xs leading-5 text-body">
                    Missing shares default to 0%, cache hits to 80%, and
                    commitment to off. The 20% commitment is illustrative; it
                    applies after other savings. A repeated prefix is different
                    from a cache hit.
                  </p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {intakeFields
                      .slice(8)
                      .map((key) => renderField(line, index, key))}
                  </div>
                </Accordion>
                {line.notes && (
                  <p className="mt-3 rounded-xl bg-canvas-soft p-3 text-xs leading-5 text-body">
                    AI note: {line.notes}
                  </p>
                )}
                {line.provider &&
                  line.model &&
                  !modelCatalog.some(
                    (model) =>
                      model.provider === line.provider &&
                      model.id === line.model,
                  ) && (
                    <p className="mt-3 text-xs leading-5 text-accent-ink">
                      This model is not in our priced catalog. Select a reviewed
                      ID from the suggestions or keep it for manual follow-up;
                      its cost will remain unavailable.
                    </p>
                  )}
                {missingIntakeFields(line).length > 0 && (
                  <p className="mt-3 text-xs leading-5 text-accent-ink">
                    Still needed:{" "}
                    {missingIntakeFields(line)
                      .map((key) => intakeFieldLabels[key].toLowerCase())
                      .join(", ")}
                    .
                  </p>
                )}
              </fieldset>
            ))}
          </div>
          <p className="mt-5 text-xs leading-5 text-body">
            Applying replaces your current draft with these reviewed workloads.
            Your draft stays unchanged until you confirm.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="submit"
              className="pressable inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold"
            >
              Replace draft with reviewed workloads{" "}
              <ArrowRight size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="pressable min-h-11 rounded-full border border-line px-4 text-sm font-medium"
              onClick={() => {
                setResult(null);
                setError("");
                requestAnimationFrame(() => descriptionRef.current?.focus());
              }}
            >
              Discard extraction
            </button>
          </div>
        </form>
      )}
      {busy && (
        <p role="status" className="sr-only">
          Reading your description. You can keep using the manual form.
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="mt-4 rounded-xl bg-accent-soft p-3 text-xs leading-5 text-accent-ink"
        >
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mt-4 text-xs leading-5 text-body">
          {message}
        </p>
      )}
    </section>
  );
}
