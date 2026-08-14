# Meridian Intelligence

A real estate portfolio management platform: a data pipeline that turns raw property, lease, and
billing spreadsheets into a governed analytics warehouse, surfaced through a dashboard, an
interactive map, and a natural-language AI assistant.

> This repository is shared as a portfolio piece. Environment configuration, deployment details,
> and credentials for the live system have been intentionally omitted.

## What it does

- **Imports** portfolio data from Excel exports — assets, owners, tenants, leases, condominiums,
  appraisals, energy certificates, and rent billings — into a normalized PostgreSQL schema.
- **Transforms** that data on a nightly schedule into a dedicated analytics schema: dimension
  tables, fact tables, and pre-computed marts (rent trend regression, vacancy scoring, lease
  expiry, total return, amenity impact).
- **Serves** the results through a dashboard, an interactive map, and an AI assistant that
  answers portfolio questions in natural language by querying the warehouse directly, plus a
  read-only feed for BI tooling.

## Architecture

A pnpm/Turborepo monorepo with three apps and two shared packages:

```
apps/
├── reporting/    Next.js — dashboard, map, and AI assistant
├── importer/     Next.js — Excel upload UI
└── api/          Hono API — import endpoint + nightly ETL

packages/
├── db/           Prisma schema/client — operational (OLTP) data
└── reporting/    Prisma schema/client — analytics schema
```

**Data flow:**

```
Excel upload (importer)
        │
        ▼
  Import API  ──▶  Operational schema (system of record)
                          │
                          │  nightly ETL
                          ▼
                  Analytics schema
                          │
            ┌─────────────┼─────────────┐
            ▼             ▼             ▼
      Dashboard/map   AI assistant   BI tooling
```

Both schemas live in the same database. The operational schema is the system of record; the
analytics schema is rebuilt from it nightly and is what every analytical surface reads from —
nothing analytical queries the operational schema directly.

### ETL pipeline

Five phases, run in order, each depending on the last:

| Phase | Output | How |
|---|---|---|
| 1 | Dimensions (assets, tenants, developments, ...) | SQL, cross-schema upsert |
| 2 | Facts (rent billings, monthly costs, monthly snapshots) | SQL, cross-schema upsert |
| 3 | Rent trend regression per lease | TypeScript |
| 4 | Vacancy periods, lease expiry, sell/stability scoring | TypeScript |
| 5 | Tenant history, value history, total return, amenity impact | TypeScript |

SQL handles anything expressible as a set-based upsert. TypeScript handles anything SQL can't
express cleanly — regression, gap detection, CAGR, composite scoring. Every run is logged for
audit and incremental-load tracking.

### AI assistant

A chat interface backed by an LLM with two tools: one for open-ended analytical questions
(revenue, occupancy, costs, trends), and one for map/location queries.

The interesting engineering problem here was **letting an LLM query a real database safely**.
The initial version accepted free-text SQL and SQL fragments from the model with only a
surface-level check — functional, but not something you'd want in front of real data. The
current version:

- Runs through a dedicated, read-only database role scoped to the analytics schema only — no
  write access, no reach into the operational schema, enforced at the database level, not just
  in application code.
- Validates every model-generated query with a real SQL parser before execution: single
  statement only, `SELECT`-only, every table reference schema-checked, comments and stacked
  statements rejected.
- Enforces a server-side row cap regardless of what the query itself specifies.
- Replaced free-text filter parameters with typed, enum-constrained inputs and parameterized
  queries wherever the model needs to filter data, rather than letting it write SQL fragments
  directly.

## Tech stack

- **Frontend:** Next.js, React, Tailwind CSS, Mapbox GL
- **Backend:** Hono, Prisma (two schema-scoped clients)
- **Database:** PostgreSQL with PostGIS
- **AI:** Gemini via the Vercel AI SDK, with tool-calling constrained to a locked-down read path
- **Tooling:** pnpm workspaces, Turborepo, TypeScript throughout

## Project structure

```
apps/reporting/
├── app/                Dashboard, map, and AI assistant pages
├── lib/ai-tools.ts     AI assistant's tools + system prompt
├── lib/db-readonly.ts  Locked-down connection pool for AI queries
└── lib/sql-guard.ts    SQL validation before any AI-generated query runs

apps/api/
├── src/importer/       xlsx parsing, row mapping, import logic
├── src/etl/phases/     The five ETL phases described above
└── src/routes/         Import and ETL trigger endpoints

packages/db/          Schema for operational data
packages/reporting/   Schema for analytics data
```

## Notes

- All analytical surfaces read exclusively from the analytics schema, which is rebuilt nightly
  and never written to directly outside the ETL.
- The AI assistant's database access is intentionally more restricted than the rest of the
  application — separate role, separate connection pool, parsed-and-validated SQL, hard row
  limits — see `apps/reporting/lib/sql-guard.ts`.
- Sample/demo data used during development is entirely fictional, generated with `faker.js` —
  see `packages/db/prisma/seed.ts`.
