"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  LockKeyhole,
  Link2,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { CostBreakdown } from "./cost-breakdown";
import { TrimMark } from "./trim-mark";
import { SaveReport } from "./save-report";
import { RecommendationResults } from "./recommendation-results";
import { WorkloadEditor } from "./workload-editor";
import { PlainEnglishIntake } from "./plain-english-intake";
import { PanelReveal, TextReveal, Accordion } from "./motion";
import { calculateCurrentSpend, formatCost } from "@/lib/cost-engine";
import { HeroIllustration } from "./hero-illustration";
import {
  createWorkload,
  MAX_WORKLOADS,
  parseSavedWorkloads,
  STORAGE_KEY,
  summarize,
  type Workload,
} from "@/lib/workload";

const format = new Intl.NumberFormat("en-US");
const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export function Workbench() {
  const [lines, setLines] = useState<Workload[]>([]);
  const [ready, setReady] = useState(false);
  const [storage, setStorage] = useState("Loading your draft…");
  const [reviewing, setReviewing] = useState(false);
  const [notice, setNotice] = useState("");
  const lastCard = useRef<HTMLFieldSetElement>(null);
  const focusAdded = useRef(false);
  const review = useRef<HTMLElement>(null);
  const pointerSubmit = useRef(false);
  const [instantReview, setInstantReview] = useState(false);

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
  function editWorkloads() {
    setReviewing(false);
    requestAnimationFrame(() =>
      document.getElementById("workloads-title")?.focus(),
    );
  }

  return (
    <>
      <a href="#workloads" className="skip-link">
        Skip to calculator <ArrowDownRight size={17} aria-hidden="true" />
      </a>
      <header className="bg-white">
        <nav
          aria-label="Main navigation"
          className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8 lg:px-12"
        >
          <Link
            href="/"
            aria-label="Trim home"
            className="flex items-center gap-2 text-[32px] font-extrabold tracking-[-0.07em]"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-ink">
              <TrimMark className="size-7" />
            </span>
            trim
            <span className="ml-3 hidden border-l border-line pl-4 text-xs font-medium tracking-normal text-body sm:block">
              by Meterline
            </span>
          </Link>
          <div className="flex items-center gap-7">
            <a
              href="#how-it-works"
              className="hidden text-sm font-semibold md:block"
            >
              How it works
            </a>
            <a
              href="#workloads"
              className="pressable inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold"
            >
              Try the calculator <ArrowDownRight size={17} />
            </a>
          </div>
        </nav>
      </header>

      <main>
        <section
          aria-labelledby="hero-title"
          className="hero-grid relative isolate overflow-hidden bg-canvas-soft"
        >
          <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-8 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[1.3fr_1fr] lg:px-12">
            <TextReveal>
              <p className="eyebrow t-stagger-line t-stagger-line--1 mb-6">
                Big ideas. Smaller API bills.
              </p>
              <h1
                id="hero-title"
                className="t-stagger-line t-stagger-line--2 display-text text-[clamp(3.25rem,7.4vw,6rem)]"
              >
                GOOD MODELS.
                <br />
                SMALLER
                <br />
                BILLS.
              </h1>
              <div className="t-stagger-line t-stagger-line--3">
                <p className="mt-6 max-w-md text-base leading-7 text-body sm:text-lg">
                  Give every task the model it needs.
                  <br className="hidden sm:block" /> Find what you could save,
                  with the math to back it up.
                </p>
                <a
                  href="#workloads"
                  className="pressable mt-7 inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-primary px-7 text-base font-semibold"
                >
                  Find my savings <ArrowRight size={19} />
                </a>
                <p className="mt-5 flex items-center gap-2 text-xs text-body">
                  <LockKeyhole size={14} /> No account. No API keys. Free to
                  use.
                </p>
              </div>
            </TextReveal>
            <HeroIllustration />
          </div>
        </section>

        <section
          id="workloads"
          className="scroll-mt-6 bg-white px-5 py-12 sm:px-8 sm:py-16 lg:px-12"
        >
          <div className="mx-auto max-w-[1184px]">
            <div className="mb-7 flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="eyebrow mb-3">Your savings, worked out.</p>
                <h2
                  id="workloads-title"
                  tabIndex={-1}
                  className="max-w-xl text-[clamp(1.9rem,3.5vw,2.75rem)] leading-[1.05] font-bold tracking-[-0.05em] outline-none"
                >
                  {reviewing
                    ? "A clearer picture of your AI bill."
                    : "Let’s see what you’re working with."}
                </h2>
                {!reviewing && (
                  <p className="mt-3 max-w-xl text-sm leading-6 text-body">
                    Estimate current or planned text workloads. Image-input
                    pricing isn’t supported yet.
                  </p>
                )}
              </div>
              <ol
                aria-label="Your progress"
                className="flex items-center gap-3 text-xs font-semibold"
              >
                <li aria-current={reviewing ? undefined : "step"}>
                  <button
                    type="button"
                    onClick={reviewing ? editWorkloads : undefined}
                    className={`pressable flex min-h-11 items-center gap-2 rounded-full px-4 ${reviewing ? "bg-canvas-soft" : "bg-ink text-white"}`}
                  >
                    <span className="text-[10px]">01</span> Workload
                  </button>
                </li>
                <li aria-hidden="true">
                  <ArrowRight size={15} />
                </li>
                <li
                  aria-current={reviewing ? "step" : undefined}
                  className={`flex min-h-11 items-center gap-2 rounded-full px-4 ${reviewing ? "bg-ink text-white" : "text-body"}`}
                >
                  <span className="text-[10px]">02</span> Compare
                </li>
              </ol>
            </div>

            <div className="rounded-[32px] bg-canvas-soft p-3 sm:p-6 lg:p-8">
              {reviewing ? (
                <PanelReveal panelRef={review} instant={instantReview}>
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={editWorkloads}
                      className="pressable inline-flex min-h-11 items-center gap-2 rounded-full border border-ink px-5 text-sm font-semibold"
                    >
                      <ArrowLeft size={16} />
                      Edit workload
                    </button>
                    <div className="flex flex-wrap gap-3">
                      <a
                        href="#save-report"
                        className="pressable inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold"
                      >
                        <Link2 size={16} aria-hidden="true" /> Save & share
                      </a>
                      <button
                        type="button"
                        onClick={exportDraft}
                        className="pressable inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold"
                      >
                        <Download size={16} aria-hidden="true" /> Download
                        inputs (JSON)
                      </button>
                    </div>
                  </div>
                  <p className="mb-5 text-sm text-body">
                    {format.format(totals.requests)} requests across{" "}
                    {lines.length}{" "}
                    {lines.length === 1 ? "workload" : "workloads"} each month.
                  </p>
                  <RecommendationResults lines={lines} />
                  <SaveReport lines={lines} />
                  <Accordion
                    title="See the current-cost breakdown"
                    className="mt-5 rounded-3xl bg-white px-5 text-sm sm:px-7"
                  >
                    <CostBreakdown lines={lines} />
                  </Accordion>
                </PanelReveal>
              ) : (
                <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
                  <div className="min-w-0">
                    {ready && (
                      <PlainEnglishIntake
                        onApply={(reviewedLines) => {
                          setLines(reviewedLines);
                          setNotice(
                            "Reviewed AI fields applied. Check your workloads, then compare.",
                          );
                          requestAnimationFrame(() =>
                            document
                              .querySelector<HTMLFieldSetElement>(
                                "#workloads fieldset",
                              )
                              ?.querySelector("input")
                              ?.focus(),
                          );
                        }}
                      />
                    )}
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        setInstantReview(!pointerSubmit.current);
                        pointerSubmit.current = false;
                        setReviewing(true);
                      }}
                      className="min-w-0"
                    >
                      <div className="space-y-4">
                        {!ready && (
                          <div
                            role="status"
                            className="rounded-3xl bg-white p-8 text-sm text-body"
                          >
                            Loading your workload…
                          </div>
                        )}
                        {lines.map((line, index) => (
                          <WorkloadEditor
                            key={line.id}
                            line={line}
                            index={index}
                            cardRef={
                              index === lines.length - 1 ? lastCard : undefined
                            }
                            canRemove={lines.length > 1}
                            onChange={(patch) => update(line.id, patch)}
                            onRemove={() => {
                              setLines(
                                lines.filter((item) => item.id !== line.id),
                              );
                              setNotice(`Workload ${index + 1} removed.`);
                            }}
                          />
                        ))}
                      </div>
                      <button
                        type="button"
                        disabled={!ready || lines.length >= MAX_WORKLOADS}
                        onClick={() => {
                          focusAdded.current = true;
                          setLines([...lines, createWorkload()]);
                        }}
                        className="pressable mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-full border border-ink text-sm font-semibold disabled:opacity-40"
                      >
                        <Plus size={18} /> Add another workload
                        <span className="ml-2 text-xs font-normal text-body">
                          {lines.length}/{MAX_WORKLOADS}
                        </span>
                      </button>
                      <div className="mt-6 rounded-3xl bg-white p-5 sm:p-6">
                        <button
                          type="submit"
                          disabled={!ready}
                          onClick={(event) => {
                            pointerSubmit.current = event.detail > 0;
                          }}
                          className="pressable flex min-h-14 w-full items-center justify-center gap-3 rounded-full bg-primary px-6 text-base font-semibold disabled:opacity-40"
                        >
                          Compare model options <ArrowRight size={20} />
                        </button>
                        <p
                          role="status"
                          className="mt-4 flex items-center justify-center gap-2 text-xs text-body"
                        >
                          {storage.startsWith("Draft saved") ? (
                            <Check size={14} />
                          ) : (
                            <LockKeyhole size={13} />
                          )}
                          {storage}
                        </p>
                      </div>
                    </form>
                  </div>
                  <aside className="space-y-4 lg:sticky lg:top-6">
                    <section className="overflow-hidden rounded-3xl bg-white">
                      <div className="p-6">
                        <p className="eyebrow">Your starting point</p>
                        <div className="mt-5 flex items-center gap-2 text-sm text-body">
                          <span className="flex size-6 items-center justify-center rounded-full border border-line text-[10px] font-semibold">
                            $
                          </span>{" "}
                          Monthly list-price estimate
                        </div>
                        <p className="mt-3 text-[clamp(2rem,4vw,3rem)] leading-tight font-semibold tracking-[-0.055em] break-all tabular-nums">
                          {spend.complete
                            ? formatCost(spend.subtotalNanodollars)
                            : "—"}
                          <span className="ml-2 text-sm font-normal tracking-normal text-body">
                            /mo
                          </span>
                        </p>
                        <p className="mt-3 text-xs leading-5 text-body">
                          {spend.complete
                            ? "This is your baseline. Let’s see whether another model could cost less."
                            : "Choose your models to put a number on your current usage."}
                        </p>
                        <dl className="mt-6 space-y-3 border-t border-line pt-5">
                          {[
                            [
                              "Monthly requests",
                              compact.format(totals.requests),
                            ],
                            ["Input tokens", compact.format(totals.input)],
                            ["Output tokens", compact.format(totals.output)],
                          ].map(([label, value]) => (
                            <div
                              key={label}
                              className="flex items-center justify-between gap-3 text-sm"
                            >
                              <dt className="text-body">{label}</dt>
                              <dd className="font-semibold tabular-nums">
                                {value}
                              </dd>
                            </div>
                          ))}
                        </dl>
                        {!spend.complete && ready && (
                          <p className="mt-4 text-xs text-body">
                            {spend.pricedCount} of {lines.length} workloads
                            priced.
                          </p>
                        )}
                      </div>
                      <div className="flex items-start gap-2.5 bg-[#f8f5ef] px-6 py-4 text-xs leading-5 text-body">
                        <ShieldCheck size={16} className="mt-0.5 shrink-0" />
                        Your draft is saved on this device. If you use AI
                        intake, your description is sent to Groq for extraction.
                      </div>
                    </section>
                    <div className="rounded-3xl bg-ink p-6 text-white">
                      <span className="mb-4 flex size-10 items-center justify-center rounded-full bg-primary text-ink">
                        <TrimMark className="size-7" />
                      </span>
                      <h3 className="text-xl leading-tight font-semibold tracking-tight">
                        A fair comparison.
                        <br />
                        No magical savings.
                      </h3>
                      <p className="mt-3 text-sm leading-6 text-white/75">
                        Real list prices. Clear quality tiers. And an honest
                        answer when you’re already spending wisely.
                      </p>
                    </div>
                    <p className="px-2 text-xs leading-5 text-body">
                      Estimates use uncached text at standard global rates.
                      Supported savings are shown in the comparison. Taxes and
                      other fees are excluded.
                    </p>
                  </aside>
                </div>
              )}
              <p role="status" className="mt-3 text-xs text-body">
                {notice}
              </p>
            </div>
          </div>
        </section>

        <section
          id="how-it-works"
          className="scroll-mt-8 bg-white px-5 pb-16 sm:px-8 lg:px-12"
        >
          <div className="mx-auto max-w-[1184px] border-t border-line pt-12">
            <p className="eyebrow">Less guesswork. More clarity.</p>
            <h2 className="mt-4 text-3xl font-bold tracking-[-0.045em] sm:text-4xl">
              Three steps to a better fit.
            </h2>
            <div className="mt-8 grid gap-7 md:grid-cols-3">
              {[
                [
                  "01",
                  "Tell us what you run.",
                  "Pick your model, task, and monthly usage. Rough estimates are a good starting point.",
                ],
                [
                  "02",
                  "See your options.",
                  "Compare models that match your task and quality needs, with prices and sources you can inspect.",
                ],
                [
                  "03",
                  "Make an informed switch.",
                  "Review the trade-offs, test your own prompts, and decide whether the savings are worth it.",
                ],
              ].map(([number, title, description]) => (
                <article key={number}>
                  <span className="flex size-11 items-center justify-center rounded-full bg-canvas-soft text-sm font-semibold">
                    {number}
                  </span>
                  <h3 className="mt-5 text-lg font-semibold tracking-tight">
                    {title}
                  </h3>
                  <p className="mt-3 max-w-xs text-sm leading-6 text-body">
                    {description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer className="bg-ink px-5 py-10 text-white sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-[1184px] flex-wrap items-center justify-between gap-6">
          <div>
            <p className="flex items-center gap-2 text-3xl font-bold tracking-[-0.06em] text-primary">
              <TrimMark className="size-8" />
              trim
            </p>
            <p className="mt-2 text-sm text-white/70">
              A little less spend. A little more possibility.
            </p>
          </div>
          <p className="text-xs text-white/60">
            Built for the Meterline assignment · Early build
          </p>
        </div>
      </footer>
    </>
  );
}
