"use client";

import Link from "next/link";

export default function ReportError({ reset }: { reset: () => void }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas-soft p-6">
      <div className="max-w-md rounded-3xl bg-white p-8">
        <p className="eyebrow">Try again shortly</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight">
          The report couldn’t load.
        </h1>
        <p className="mt-4 text-sm leading-6 text-body">
          The saved comparison is temporarily unavailable. Try again or return
          to the calculator.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={reset}
            className="pressable min-h-12 rounded-full bg-primary px-6 text-sm font-semibold"
          >
            Try again
          </button>
          <Link
            href="/"
            className="pressable inline-flex min-h-12 items-center rounded-full border border-line px-6 text-sm font-semibold"
          >
            Open calculator
          </Link>
        </div>
      </div>
    </main>
  );
}
