"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, LoaderCircle, Mail } from "lucide-react";
import { reportEmailRequestSchema } from "@/lib/report-email";
import { control } from "./workload-editor";

export function ReportEmailForm({ reportId }: { reportId: string }) {
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [queued, setQueued] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef<AbortController | null>(null);
  const id = useId();
  const confirmation = useRef<HTMLDivElement>(null);
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    if (queued) confirmation.current?.focus();
  }, [queued]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending.current) return;
    const parsed = reportEmailRequestSchema.safeParse({
      email,
      company,
      website,
    });
    if (!parsed.success) {
      setError(
        "Enter a valid email. Company names can be up to 120 characters.",
      );
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/reports/${reportId}/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(60_000),
        ]),
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(
          typeof body.error === "string"
            ? body.error
            : "Email could not be confirmed. Your report link still works; please try again.",
        );
      if (body.status !== "queued")
        throw new Error(
          "We couldn't confirm the email request. Please try again.",
        );
      if (!controller.signal.aborted) setQueued(true);
    } catch (failure) {
      if (!controller.signal.aborted)
        setError(
          failure instanceof Error &&
            !["TimeoutError", "TypeError", "SyntaxError"].includes(failure.name)
            ? failure.message
            : "Email could not be confirmed. Your saved link still works. Try again to reuse the same request.",
        );
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <div className="mt-6 border-t border-line pt-5">
      <h4
        id={`${id}-title`}
        className="flex items-center gap-2 text-base font-semibold"
      >
        <Mail size={17} aria-hidden="true" /> A copy for your inbox?
      </h4>
      {queued ? (
        <div
          ref={confirmation}
          tabIndex={-1}
          role="status"
          className="mt-4 flex items-start gap-2 rounded-xl bg-accent-soft p-4 text-sm leading-6 text-accent-ink"
        >
          <Check size={17} className="mt-1 shrink-0" aria-hidden="true" />
          <p>
            Email queued. Check your inbox or spam folder. Your saved link is
            also available above.
          </p>
        </div>
      ) : (
        <form
          onSubmit={submit}
          aria-labelledby={`${id}-title`}
          className="mt-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="field text-xs!">
              Email address
              <input
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                className={control}
                placeholder="you@company.com"
                value={email}
                disabled={busy}
                aria-describedby={`${id}-privacy`}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setError("");
                }}
              />
            </label>
            <label className="field text-xs!">
              <span className="flex justify-between gap-2">
                Company <span className="font-normal text-body">Optional</span>
              </span>
              <input
                type="text"
                autoComplete="organization"
                maxLength={120}
                className={control}
                placeholder="Company name"
                value={company}
                disabled={busy}
                onChange={(event) => {
                  setCompany(event.target.value);
                  setError("");
                }}
              />
            </label>
          </div>
          <div
            aria-hidden="true"
            className="absolute -left-[10000px] h-px w-px overflow-hidden"
          >
            <label>
              Leave this field empty
              <input
                name="website"
                type="text"
                autoComplete="off"
                tabIndex={-1}
                value={website}
                onChange={(event) => setWebsite(event.target.value)}
              />
            </label>
          </div>
          <p id={`${id}-privacy`} className="mt-3 text-xs leading-5 text-body">
            We store your email and optional company privately to send this
            report. They stay off the public link. This does not subscribe you
            to marketing.
          </p>
          <button
            type="submit"
            disabled={busy}
            className="pressable mt-4 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? (
              <LoaderCircle
                size={17}
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Mail size={17} aria-hidden="true" />
            )}
            {busy
              ? "Requesting your email…"
              : error
                ? "Try email again"
                : "Email me this report"}
          </button>
          {error && (
            <p
              role="alert"
              className="mt-4 rounded-xl bg-accent-soft p-3 text-xs leading-5 text-accent-ink"
            >
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
