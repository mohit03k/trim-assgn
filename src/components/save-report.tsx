"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Copy, Link2, LoaderCircle } from "lucide-react";
import { recommendWorkloads } from "@/lib/recommendations";
import { reportIdSchema } from "@/lib/saved-report";
import type { Workload } from "@/lib/workload";
import { ReportEmailForm } from "./report-email-form";

export function SaveReport({ lines }: { lines: Workload[] }) {
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");
  const [reportId, setReportId] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  if (!recommendWorkloads(lines).complete) return null;

  async function save() {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workloads: lines }),
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(30_000),
        ]),
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(
          typeof body.error === "string"
            ? body.error
            : "Your report could not be saved. Please try again.",
        );
      if (
        !reportIdSchema.safeParse(body.id).success ||
        body.path !== `/report/${body.id}`
      )
        throw new Error(
          "We couldn't confirm the saved link. Please try again.",
        );
      if (!controller.signal.aborted) {
        setUrl(new URL(body.path, window.location.origin).href);
        setReportId(body.id);
      }
    } catch (failure) {
      if (!controller.signal.aborted)
        setError(
          failure instanceof Error &&
            !["TimeoutError", "TypeError", "SyntaxError"].includes(failure.name)
            ? failure.message
            : "We couldn't save your report. Your results are still here; please try again.",
        );
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setError("");
    } catch {
      setError(
        "Copy isn't available in this browser. Select and copy the link below.",
      );
    }
  }

  return (
    <section
      aria-labelledby="save-report-title"
      className="mt-5 rounded-3xl border border-line bg-white p-5 sm:p-7"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-ink">
          <Link2 size={18} aria-hidden="true" />
        </span>
        <div>
          <h3
            id="save-report-title"
            className="text-lg font-semibold tracking-tight"
          >
            Keep this comparison handy.
          </h3>
          <p className="mt-1 max-w-xl text-sm leading-6 text-body">
            Save a snapshot you can open later or share with your team. The
            figures and pricing assumptions stay as they are today.
          </p>
        </div>
      </div>
      <p className="mt-4 text-xs leading-5 text-body">
        Anyone with the link can see the models, usage, and savings. Workload
        names and contact details are excluded.
      </p>
      {url ? (
        <div className="mt-5">
          <p
            role="status"
            className="flex items-center gap-2 text-sm font-medium"
          >
            <Check size={16} aria-hidden="true" /> Your report is saved.
          </p>
          <label className="field mt-4 text-xs!">
            Public report link
            <input
              readOnly
              value={url}
              onFocus={(event) => event.target.select()}
              className="form-control h-12 w-full rounded-xl border border-line bg-canvas-soft px-4 text-sm outline-none focus:border-ink focus:ring-2 focus:ring-ink/15"
            />
          </label>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={copy}
              className="pressable inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold"
            >
              {copied ? (
                <Check size={16} aria-hidden="true" />
              ) : (
                <Copy size={16} aria-hidden="true" />
              )}
              {copied ? "Copied" : "Copy link"}
            </button>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="pressable inline-flex min-h-12 items-center gap-2 rounded-full border border-line px-5 text-sm font-semibold"
            >
              Open report <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </div>
          <ReportEmailForm reportId={reportId} />
          {copied && (
            <p role="status" className="sr-only">
              Report link copied.
            </p>
          )}
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={save}
          className="pressable mt-5 inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold disabled:opacity-60"
        >
          {busy ? (
            <LoaderCircle
              size={17}
              className="motion-safe:animate-spin"
              aria-hidden="true"
            />
          ) : (
            <Link2 size={17} aria-hidden="true" />
          )}
          {busy ? "Saving your report…" : "Save & get a public link"}
        </button>
      )}
      {error && (
        <p
          role="alert"
          className="mt-4 rounded-xl bg-accent-soft p-3 text-xs leading-5 text-accent-ink"
        >
          {error}
        </p>
      )}
    </section>
  );
}
