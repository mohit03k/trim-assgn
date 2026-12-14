"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ModelPicker } from "./model-picker";
import { CostBreakdown } from "./cost-breakdown";
import { RecommendationResults } from "./recommendation-results";
import { calculateCurrentSpend, formatCost } from "@/lib/cost-engine";
import {
  ArrowDownRight,
  ArrowRight,
  Check,
  ChevronDown,
  Download,
  Layers3,
  LockKeyhole,
  Plus,
  Scissors,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import {
  createWorkload,
  MAX_WORKLOADS,
  parseSavedWorkloads,
  providers,
  qualities,
  STORAGE_KEY,
  summarize,
  tasks,
  type Workload,
} from "@/lib/workload";

const format = new Intl.NumberFormat("en-US");
const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const control =
  "h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm text-stone-900 shadow-xs outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15";

export function Workbench() {
  const [lines, setLines] = useState<Workload[]>([]);
  const [ready, setReady] = useState(false);
  const [storage, setStorage] = useState("Loading your draft…");
  const [reviewing, setReviewing] = useState(false);
  const [notice, setNotice] = useState("");
  const lastCard = useRef<HTMLFieldSetElement>(null);
  const focusAdded = useRef(false);
  const review = useRef<HTMLElement>(null);

  /* Draft restoration is intentionally client-only to keep browser storage out of
     server rendering. The second effect reports the result of the storage write.
     Both synchronize with an external system, with bounded extra renders. */
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    let initial: Workload[] | null = null;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      initial = saved ? parseSavedWorkloads(saved) : null;
      if (saved && !initial)
        setNotice(
          "Your previous draft could not be restored. Start a new workload below.",
        );
    } catch {
      setNotice(
        "Browser storage is unavailable. Export your draft before leaving.",
      );
    }
    setLines(initial ?? [createWorkload()]);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
      setStorage("Draft saved on this device");
    } catch {
      setStorage("Draft isn’t saved — export to keep it");
    }
  }, [lines, ready]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (focusAdded.current) {
      lastCard.current?.querySelector("input")?.focus();
      focusAdded.current = false;
    }
  }, [lines.length]);

  useEffect(() => {
    if (reviewing) review.current?.focus();
  }, [reviewing]);

  function update(id: string, patch: Partial<Workload>) {
    setLines((current) =>
      current.map((line) => (line.id === id ? { ...line, ...patch } : line)),
    );
    setReviewing(false);
  }

  function exportDraft() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify({ version: 1, workloads: lines }, null, 2)], {
        type: "application/json",
      }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "trim-workload.json";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("Workload exported. You can keep editing your draft.");
  }

  const totals = summarize(lines);
  const spend = calculateCurrentSpend(lines);
  return (
    <>
      <a
        href="#workloads"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3"
      >
        Skip to workload form
      </a>
      <header className="border-b border-stone-200 bg-[#fafaf7]">
        <div className="mx-auto flex h-20 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link
            href="/"
            aria-label="Trim home"
            className="flex items-center gap-2.5 text-2xl font-semibold tracking-tight"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-900 text-lime-200">
              <Scissors size={20} strokeWidth={1.7} />
            </span>
            trim
            <span className="ml-3 hidden border-l border-stone-300 pl-4 text-xs font-normal tracking-normal text-stone-500 sm:block">
              by Meterline
            </span>
          </Link>
          <a
            href="#how-it-works"
            className="flex items-center gap-2 text-sm text-stone-600"
          >
            How it works <ArrowDownRight size={15} />
          </a>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 pt-12 pb-12 sm:px-8 sm:pt-16">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-600">
          <span className="size-1.5 rounded-full bg-emerald-700" /> A smaller
          bill starts here
        </div>
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <h1 className="max-w-xl text-[clamp(2.5rem,5vw,3.7rem)] leading-[1.08] font-medium tracking-[-0.055em]">
              Make every
              <br className="sm:hidden" /> token count.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-stone-600">
              Your workload. A little more clarity. Map how you use LLMs
              <br className="hidden lg:block" /> and take the first step toward
              a leaner AI bill.
            </p>
          </div>
          <div className="mb-1 flex items-center gap-2 text-xs text-stone-500">
            <LockKeyhole size={14} /> No API keys. No account needed.
          </div>
        </div>

        <ol
          aria-label="Your progress"
          className="mt-10 mb-8 flex items-center gap-3 border-y border-stone-200 py-5 text-sm sm:gap-5"
        >
          <li
            aria-current={reviewing ? undefined : "step"}
            className="flex items-center gap-2.5 font-medium text-emerald-900"
          >
            <span className="flex size-6 items-center justify-center rounded-full bg-emerald-900 text-xs text-white">
              1
            </span>
            Your workload
          </li>
          <li aria-hidden="true" className="h-px flex-1 bg-stone-200" />
          <li
            aria-current={reviewing ? "step" : undefined}
            className={`flex items-center gap-2.5 ${reviewing ? "font-medium text-emerald-900" : "text-stone-500"}`}
          >
            <span className="flex size-6 items-center justify-center rounded-full border border-stone-300 text-xs">
              2
            </span>
            <span>Find savings</span>
          </li>
        </ol>

        <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2
                  id="workloads"
                  className="text-xl font-semibold tracking-tight"
                >
                  Tell us what you run
                </h2>
                <p className="mt-1.5 text-sm text-stone-500">
                  One workload per task or model. Estimates are fine.
                </p>
              </div>
              <span className="rounded-md bg-stone-100 px-2 py-1 text-[10px] font-medium tracking-widest text-stone-500 uppercase">
                Manual entry
              </span>
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                setReviewing(true);
              }}
            >
              <div className="space-y-4">
                {!ready && (
                  <div
                    role="status"
                    className="rounded-xl border border-stone-200 bg-white p-8 text-sm text-stone-500"
                  >
                    Loading your workload…
                  </div>
                )}
                {lines.map((line, index) => (
                  <fieldset
                    key={line.id}
                    ref={index === lines.length - 1 ? lastCard : undefined}
                    className="min-w-0 rounded-xl border border-stone-200 bg-white p-5 shadow-[0_2px_4px_0_rgb(0_0_0/0.02)] sm:p-6"
                  >
                    <legend className="sr-only">Workload {index + 1}</legend>
                    <div className="mb-6 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <span className="flex size-7 items-center justify-center rounded-md bg-stone-100 font-mono text-xs text-stone-500">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="text-sm font-semibold">
                          {line.name || "Untitled workload"}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={lines.length === 1}
                        onClick={() => {
                          setLines(lines.filter((item) => item.id !== line.id));
                          setReviewing(false);
                          setNotice(`Workload ${index + 1} removed.`);
                        }}
                        aria-label={`Remove workload ${index + 1}`}
                        className="pressable flex size-9 items-center justify-center rounded-lg text-stone-500 disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
                      <label className="field sm:col-span-2">
                        <span className="flex items-center justify-between">
                          Workload name
                          <span className="font-normal text-stone-500">
                            Optional
                          </span>
                        </span>
                        <input
                          className={control}
                          maxLength={80}
                          placeholder="e.g. Customer support assistant"
                          value={line.name}
                          onChange={(e) =>
                            update(line.id, { name: e.target.value })
                          }
                        />
                      </label>
                      <label className="field">
                        Provider
                        <div className="relative">
                          <select
                            className={`${control} appearance-none pr-9`}
                            value={line.provider}
                            onChange={(e) =>
                              update(line.id, {
                                provider: e.target
                                  .value as Workload["provider"],
                                model: "",
                              })
                            }
                          >
                            {providers.map((provider) => (
                              <option key={provider}>{provider}</option>
                            ))}
                          </select>
                          <ChevronDown
                            aria-hidden="true"
                            className="pointer-events-none absolute top-3.5 right-3 text-stone-400"
                            size={15}
                          />
                        </div>
                      </label>
                      <ModelPicker
                        line={line}
                        control={control}
                        onChange={(model) => update(line.id, { model })}
                      />
                      <label className="field sm:col-span-2">
                        What does it do?
                        <select
                          className={control}
                          value={line.task}
                          onChange={(e) =>
                            update(line.id, {
                              task: e.target.value as Workload["task"],
                            })
                          }
                        >
                          {tasks.map((task) => (
                            <option key={task}>{task}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <div className="mt-6 grid gap-4 border-t border-stone-100 pt-6 sm:grid-cols-3">
                      {(
                        [
                          ["requests", "Requests / month", 1e9],
                          ["inputTokens", "Input tokens / request", 1e7],
                          ["outputTokens", "Output tokens / request", 1e7],
                        ] as const
                      ).map(([key, label, max]) => (
                        <label key={key} className="field">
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
                            onChange={(e) => {
                              if (
                                e.target.value === "" ||
                                (Number.isSafeInteger(Number(e.target.value)) &&
                                  Number(e.target.value) >= 0 &&
                                  Number(e.target.value) <= max)
                              )
                                update(line.id, {
                                  [key]: Number(e.target.value),
                                });
                            }}
                          />
                        </label>
                      ))}
                    </div>
                    <label className="field mt-5">
                      How much quality do you need?
                      <select
                        className={control}
                        value={line.quality}
                        onChange={(e) =>
                          update(line.id, {
                            quality: e.target.value as Workload["quality"],
                          })
                        }
                      >
                        {qualities.map((quality) => (
                          <option key={quality}>{quality}</option>
                        ))}
                      </select>
                    </label>
                    <details className="mt-6 rounded-lg border border-stone-200 bg-stone-50/60">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-4 text-sm font-medium">
                        <span className="flex items-center gap-2">
                          <SlidersHorizontal size={15} /> Caching & batch
                          opportunities
                        </span>
                        <ChevronDown
                          size={15}
                          className="details-chevron shrink-0 text-stone-400"
                        />
                      </summary>
                      <div className="space-y-6 px-4 pt-1 pb-5">
                        <Range
                          label="Repeated input prefix"
                          value={line.repeatedPrefix}
                          description="Input shared across requests, such as a system prompt."
                          onChange={(value) =>
                            update(line.id, { repeatedPrefix: value })
                          }
                        />
                        <Range
                          label="Requests that can wait"
                          value={line.batchShare}
                          description="Traffic that can wait up to 24 hours for a response."
                          onChange={(value) =>
                            update(line.id, { batchShare: value })
                          }
                        />
                      </div>
                    </details>
                  </fieldset>
                ))}
              </div>
              <button
                type="button"
                disabled={!ready || lines.length >= MAX_WORKLOADS}
                onClick={() => {
                  focusAdded.current = true;
                  setLines([...lines, createWorkload()]);
                  setReviewing(false);
                }}
                className="pressable mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 text-sm font-medium text-stone-600 disabled:opacity-40"
              >
                <Plus size={16} /> Add another workload
                <span className="ml-1 text-xs font-normal text-stone-400">
                  {lines.length}/{MAX_WORKLOADS}
                </span>
              </button>
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                <p className="flex items-center gap-1.5 text-xs text-stone-500">
                  <Check size={14} className="text-emerald-700" />
                  {storage}
                </p>
                <button
                  disabled={!ready}
                  className="pressable flex min-h-11 items-center gap-2 rounded-lg bg-emerald-900 px-5 text-sm font-medium text-white disabled:opacity-40"
                >
                  Compare model options <ArrowRight size={16} />
                </button>
              </div>
            </form>
            {reviewing && (
              <section
                ref={review}
                tabIndex={-1}
                aria-label="Workload review"
                className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-6 outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                <span className="text-xs font-medium tracking-widest text-emerald-800 uppercase">
                  Your model comparison
                </span>
                <h3 className="mt-2 text-xl font-semibold tracking-tight">
                  Your workload is mapped.
                </h3>
                <p className="mt-2 text-sm leading-6 text-stone-600">
                  {format.format(totals.requests)} requests across{" "}
                  {lines.length} {lines.length === 1 ? "workload" : "workloads"}{" "}
                  each month. Review the current costs and eligible model
                  alternatives below.
                </p>
                <CostBreakdown lines={lines} />
                <RecommendationResults lines={lines} />
                <button
                  type="button"
                  onClick={exportDraft}
                  className="pressable mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg border border-emerald-800/20 bg-white px-4 text-sm font-medium text-emerald-900"
                >
                  <Download size={15} /> Export workload JSON
                </button>
              </section>
            )}
            <p role="status" className="mt-3 min-h-5 text-xs text-stone-600">
              {notice}
            </p>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-6">
            <section className="overflow-hidden rounded-xl border border-emerald-950 bg-emerald-950 text-white">
              <div className="border-b border-white/10 p-6">
                <div className="mb-5 flex items-center justify-between">
                  <span className="text-xs font-medium tracking-widest text-emerald-100/80 uppercase">
                    Monthly list-price estimate
                  </span>
                  <Layers3 size={17} className="text-emerald-200/70" />
                </div>
                <p className="text-4xl font-medium tracking-tight tabular-nums">
                  {spend.complete ? formatCost(spend.subtotalNanodollars) : "—"}
                  <span className="ml-2 text-sm font-normal tracking-normal text-emerald-100/70">
                    / month
                  </span>
                </p>
                <p className="mt-2 text-xs text-emerald-100/70">
                  {compact.format(totals.requests)} requests across{" "}
                  {lines.length} {lines.length === 1 ? "workload" : "workloads"}
                </p>
                {!spend.complete && (
                  <p className="mt-3 text-xs leading-5 text-emerald-100/90">
                    {spend.pricedCount} of {lines.length} workloads priced.
                    Choose a listed model for each workload to see a complete
                    total.
                  </p>
                )}
                <p className="mt-3 text-xs leading-5 text-emerald-100/70">
                  Uncached text at standard global rates, before fees and
                  discounts. Review your workload for the full breakdown.
                </p>
                <div className="mt-6 grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-emerald-100/70">Input tokens</p>
                    <p className="mt-1.5 text-lg tabular-nums">
                      {compact.format(totals.input)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-emerald-100/70">Output tokens</p>
                    <p className="mt-1.5 text-lg tabular-nums">
                      {compact.format(totals.output)}
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex gap-2.5 bg-white/5 px-6 py-4 text-xs leading-5 text-emerald-100/80">
                <ShieldCheck className="mt-0.5 shrink-0" size={15} />
                Your draft stays in this browser. Nothing is sent to a server.
              </div>
            </section>
            <section
              id="how-it-works"
              className="rounded-xl border border-stone-200 bg-white p-6"
            >
              <h3 className="text-sm font-semibold">
                Less guesswork. More context.
              </h3>
              <div className="mt-5 space-y-5">
                {[
                  [
                    "01",
                    "Map your usage",
                    "Add the tasks and models behind your API bill.",
                  ],
                  [
                    "02",
                    "Spot the opportunities",
                    "Compare models by task and quality. Caching, batch pricing, and routing come next.",
                  ],
                  [
                    "03",
                    "Keep the full picture",
                    "Next: save a report with the math behind every recommendation.",
                  ],
                ].map(([number, title, description]) => (
                  <div key={number} className="flex gap-3">
                    <span className="mt-0.5 font-mono text-[10px] text-stone-400">
                      {number}
                    </span>
                    <div>
                      <h4 className="text-xs font-semibold">{title}</h4>
                      <p className="mt-1.5 text-xs leading-5 text-stone-500">
                        {description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
            <p className="px-1 text-xs leading-5 text-stone-500">
              An early build, with a simple promise: useful numbers, clear
              assumptions, and no invented savings.
            </p>
          </aside>
        </div>
      </main>
      <footer className="border-t border-stone-200">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-7 text-xs text-stone-500 sm:px-8">
          <p>
            <span className="font-semibold text-stone-700">trim</span>{" "}
            <span className="mx-2">/</span> A little less spend. A little more
            possibility.
          </p>
          <p>Built for the Meterline assignment · v0.1</p>
        </div>
      </footer>
    </>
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
      <span className="flex items-center justify-between text-xs font-medium">
        <span>{label}</span>
        <span className="rounded-md border border-stone-200 bg-white px-2 py-1 font-mono text-emerald-800">
          {value}%
        </span>
      </span>
      <input
        className="mt-3 h-5 w-full cursor-pointer accent-emerald-800"
        type="range"
        min={0}
        max={100}
        step={1}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <span className="mt-1 block text-xs leading-5 text-stone-500">
        {description}
      </span>
    </label>
  );
}
