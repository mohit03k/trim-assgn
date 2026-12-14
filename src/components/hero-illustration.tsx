export function HeroIllustration() {
  return (
    <div className="flex justify-start pt-2 lg:h-full lg:items-end lg:justify-center lg:pt-0 lg:pb-10">
      <div className="dot-grid-panel w-full max-w-80 rounded-3xl border border-[#d9cdbb] p-6">
        <p className="text-2xl leading-snug font-medium tracking-[-0.035em]">
          Your biggest model
          <br />
          isn’t always your{" "}
          <span className="underline decoration-primary decoration-4 underline-offset-4">
            best fit.
          </span>
        </p>
        <p className="mt-3 text-sm text-body">Match the model to the job.</p>
        <svg
          aria-hidden="true"
          className="mt-5 text-ink"
          width="64"
          height="48"
          viewBox="0 0 64 48"
          fill="none"
        >
          <path
            d="M58 4C55 27 34 34 8 34m12-12L7 34l13 9"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}
