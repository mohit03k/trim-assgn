# Trim

Trim helps developers and founders map their LLM workloads before optimizing their API spending. This first increment implements manual workload entry and a monthly token summary for the fictional Meterline assignment.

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

Drafts are stored in localStorage on the current device. Nothing is sent to a backend in this version. There is no pricing calculation yet.

## Decisions

1. **Next.js + TypeScript:** one codebase for the current interface and later server endpoints, report pages, and social images.
2. **Tailwind CSS:** requested by the project owner; keeps responsive styling near its components.
3. **Manual entry first:** delivers a usable foundation before adding an external AI dependency.
4. **Model IDs remain free text for now:** avoids presenting an unverified catalog as current. A sourced catalog is the next step.
5. **Local drafts before server storage:** no account or infrastructure is needed to enter workloads; public reports will require backend persistence later.
