// etl/README.md
# Dashboard ETL

Populates the `dashboard` schema from `public` (OLTP).

## File structure

```
etl/
├── cron.ts                          — Entry point. Runs on a schedule.
├── index.ts                         — Main orchestrator. Calls all phases.
├── phases/
│   ├── phase1-dimensions.ts         — dim_dates, dim_assets, dim_tenants, ...
│   ├── phase2-facts.ts              — fact_rent_billings, fact_condo_payments, ...
│   ├── phase3-mart-rent-trends.ts   — Linear regression per lease
│   ├── phase4-mart-vacancy-scores.ts — Gap detection, lease expiry, sell/stability scores
│   └── phase5-mart-returns.ts       — Tenant history, CAGR, total return, amenity impact
└── utils/
    ├── logger.ts                    — Structured logger
    └── types.ts                     — Shared interfaces and math utilities
```

## Execution order

```
Phase 1  →  Dimensions (SQL, cross-schema)
Phase 2  →  Facts (SQL, cross-schema) — depends on Phase 1
Phase 3  →  mart_rent_trends (TypeScript) — reads dashboard.fact_rent_billings
Phase 4  →  mart_vacancy_periods, mart_lease_expiry, mart_asset_scores (TypeScript)
            — reads public.leases + dashboard facts + Phase 3 output
Phase 5  →  mart_asset_tenant_history, mart_asset_value_history,
            mart_total_return, mart_amenity_impact (TypeScript)
            — reads public.asset_appraisals + dashboard facts + Phase 3/4 output
Phase 6  →  etl_runs log entry updated (SUCCESS or FAILED)
```

## Environment variables

```env
DATABASE_URL=postgresql://user:pass@host:5432/dbname
ETL_CRON_SCHEDULE=0 2 * * *        # default: 02:00 Europe/Lisbon every day
ETL_PORT=3001                       # HTTP trigger port
ETL_SECRET=your-secret-here         # Bearer token for /trigger and /status
```

## Running

```bash
# Install dependencies (if not already in your main project)
npm install node-cron
npm install --save-dev @types/node-cron

# Start the cron process
npx ts-node etl/cron.ts

# Trigger manually via HTTP
curl -X POST http://localhost:3001/trigger \
  -H "Authorization: Bearer your-secret-here"

# Check last run status
curl http://localhost:3001/status \
  -H "Authorization: Bearer your-secret-here"
```

## Triggering from your Next.js app

```typescript
// In an admin API route or server action:
import { runEtl } from '@/etl'

export async function POST() {
  await runEtl('MANUAL')
  return Response.json({ ok: true })
}
```

## Key design decisions

### Why SQL for dimensions and facts?
Cross-schema `INSERT ... SELECT` with `ON CONFLICT DO UPDATE` runs entirely
inside Postgres. No data leaves the DB, no TypeScript object mapping,
orders of magnitude faster than pulling rows into Node and pushing them back.

### Why TypeScript for marts?
Linear regression, gap detection, CAGR, and composite scoring cannot be
expressed cleanly in SQL. TypeScript reads from already-clean dashboard
facts (not raw OLTP), computes, and writes back.

### Why phase order matters?
- Phase 2 (facts) reads from Phase 1 (dimensions) for FK integrity.
- Phase 3 (rent trends) reads from Phase 2 (fact_rent_billings).
- Phase 4 (lease expiry) reads from Phase 3 (mart_rent_trends) for projections.
- Phase 5 (total return) reads from Phase 3 + 4 outputs.
Out-of-order runs will produce stale or incorrect mart results.

### Reference value fallback chain
`sellingPrice ?? appraisalValue ?? bookValue`
Resolved once in Phase 1 (dim_assets) and again in Phase 4/5 mart computations.
Stored on dim_asset.reference_value as a convenience for DAX measures.

### Rent trend direction threshold
Default: ±€2/month slope = FLAT.
Change via the `threshold` parameter in `slopeToDirection()` in utils/types.ts.
Consider making this per-property-type in a future iteration
(€2 is meaningful for a small residential unit, negligible for large commercial).