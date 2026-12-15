# Trim

Trim helps developers and founders map their LLM workloads and estimate monthly API spending. The current build includes manual entry, saved drafts, a sourced model catalog, and a per-workload cost breakdown for the fictional Meterline assignment.

## Run locally

Requires Node.js 22 and npm.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. No environment variables or API keys are needed for this increment.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

Drafts are stored in localStorage on the current device. Nothing is sent to a backend in this version. Model prices are a checked-in snapshot covering six providers; sources, exceptions, and assumptions are listed in [PRICING_SOURCES.md](PRICING_SOURCES.md).

The calculator estimates an uncached list-price baseline, then compares eligible models with supported caching and batch rates. Repeated-prefix share, an editable cache-hit assumption, and batch-eligible traffic determine the estimate. Results show up to three options, monthly/annual savings, and each lever's contribution. See [MODEL_TIERS.md](MODEL_TIERS.md) for eligibility and [OPTIMIZATION_LOGIC.md](OPTIMIZATION_LOGIC.md) for the math and assumptions. Optional routing moves the entered share to a cheaper eligible model while retaining the rest on the current model. An optional, illustrative Meterline commitment takes 20% off the remaining optimized bill. Both controls default off. Old model IDs stay intact and remain unpriced until a verified catalog model is selected.

## Decisions

The interface uses oat surfaces, warm amber actions, heavy headings, and rounded cards. See [DESIGN.md](DESIGN.md). Selected transitions-dev snippets handle headline reveals, result panels, and accordions. Reduced-motion preferences are respected, and keyboard-triggered panel changes are immediate. Geist is self-hosted; its license is in `public/fonts/LICENSE.txt`.

1. **Next.js + TypeScript:** one codebase for the current interface and later server endpoints, report pages, and social images.
2. **Tailwind CSS:** requested by the project owner; keeps responsive styling near its components.
3. **Manual entry first:** delivers a usable foundation before adding an external AI dependency.
4. **Sourced catalog with explicit gaps:** provider-specific dropdowns use verified prices; unknown models stay unpriced. Integer arithmetic preserves small costs before display rounding.
5. **Local drafts before server storage:** no account or infrastructure is needed to enter workloads; public reports will require backend persistence later.
