import Link from "next/link";

export default function ReportNotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas-soft p-6">
      <div className="max-w-md rounded-3xl bg-white p-8">
        <p className="eyebrow">Report unavailable</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight">
          We couldn’t find that report.
        </h1>
        <p className="mt-4 text-sm leading-6 text-body">
          Check the full link, or create a new comparison.
        </p>
        <Link
          href="/#workloads"
          className="pressable mt-6 inline-flex min-h-12 items-center rounded-full bg-primary px-6 text-sm font-semibold"
        >
          Open the calculator
        </Link>
      </div>
    </main>
  );
}
