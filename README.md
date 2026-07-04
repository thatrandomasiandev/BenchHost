# BenchHost

**GCSP Entrepreneurship flagship** — hosted discovery-tool runs for university robotics labs.

BenchHost turns a robotics lab's perception–planning–control stack into a metered benchmark job. Labs submit stack config YAML, we queue the run, bill GPU-minutes and per-eval fees, and return a JSON certificate with compound excess, violation severity per module, and inter-module coupling coefficients.

## Problem

University robotics labs run compound visual-loop benchmarks locally. That means:

- GPU clusters sit idle between paper deadlines
- Reproducing a peer's knob map requires re-building their entire stack
- No shared metering layer for department billing

BenchHost is the hosted layer: submit YAML, poll status, download the certificate.

## Unit economics

| Line item | Rate |
|-----------|------|
| GPU compute | $2.10/min raw × 1.18 platform overhead = **$2.48/GPU-min** |
| Per eval run | **$4.50/run** (ingress, validation, certificate signing) |
| Academic free tier | 50 GPU-min + 5 eval runs/month (.edu), then 50% discount |

Typical 12 GPU-min stack with 3 seeds: ~$30 standard, $0–$15 academic depending on monthly usage.

See `lib/pricing.ts` for the full cost model.

## Quick start

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm start        # serve production build
```

## API

### `POST /api/runs`

Submit a stack config YAML and queue a benchmark run.

```json
{
  "config_yaml": "lab: usc-robotics\nmodules:\n  - perception\n  ...",
  "is_academic": true
}
```

Response `201`:

```json
{
  "id": "uuid",
  "status": "queued",
  "cost_usd": 0,
  "gpu_minutes": 12,
  "is_academic": true,
  "message": "Run queued — covered by academic free tier"
}
```

### `GET /api/runs/[id]`

Poll run status. Returns certificate JSON when `status` is `completed`.

### `GET /api/usage`

Monthly metering stats: run counts, GPU-minutes, billed USD, academic savings.

## Architecture (v1)

```
app/
  page.tsx              Landing + pricing + run console
  api/runs/route.ts     POST — validate YAML, price, queue
  api/runs/[id]/route.ts GET — status + certificate
  api/usage/route.ts    GET — metering
lib/
  pricing.ts            Unit economics model
  worker.ts             Simulated benchmark processor
  storage.ts            JSON file persistence (data/runs.json)
  types.ts              Shared contracts
```

The worker simulates a 3–4 second benchmark (queued → running → completed) and generates a deterministic certificate from the run ID and config. No real GPU is required for v1.

## Vertical slice

1. Open landing page, review pricing tiers
2. Edit stack config YAML in the console
3. Check "Academic tier" and submit
4. Poll until status shows `completed`
5. Download JSON certificate

## Roadmap

- [ ] Real GPU worker pool (Kubernetes + job queue)
- [ ] `.edu` email verification for academic tier
- [ ] Stripe billing for standard tier
- [ ] Department SSO and shared lab accounts
- [ ] SQLite → Postgres for multi-instance deploys

## License

MIT — GCSP Entrepreneurship portfolio project.
