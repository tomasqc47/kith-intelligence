# API Scaffold — Design

## Goal

Stand up a Turborepo monorepo with a TypeScript Hono API and a shared Prisma/Postgres database package. The API exposes a single hello-world endpoint. No business logic, no models — pure scaffold ready to grow.

## Stack

- **Package manager**: pnpm (workspaces)
- **Monorepo**: Turborepo
- **Runtime**: Node.js (LTS), TypeScript
- **HTTP framework**: Hono, served via `@hono/node-server`
- **Database**: PostgreSQL via Prisma (schema present, no models yet)
- **Dev runner**: `tsx watch`
- **Build**: `tsc` (per-package)

## Workspace layout

```
kith-real-estate/
├── apps/
│   └── api/                    # @kith/api — Hono server
│       ├── src/index.ts
│       ├── package.json
│       └── tsconfig.json
├── packages/
│   └── db/                     # @kith/db — Prisma client wrapper
│       ├── prisma/schema.prisma
│       ├── src/index.ts        # exports singleton `prisma`
│       ├── package.json
│       └── tsconfig.json
├── package.json                # root, private, workspace scripts
├── pnpm-workspace.yaml
├── turbo.json
├── tsconfig.base.json
├── .env.example
├── .gitignore
└── README.md
```

## Package details

### `@kith/db` (packages/db)

- `prisma/schema.prisma`: `generator client` + `datasource db` (provider `postgresql`, `url = env("DATABASE_URL")`). No models.
- `src/index.ts`: exports a singleton `PrismaClient` instance (with a `globalThis` guard so dev hot-reload doesn't open new connections each reload).
- Scripts: `db:generate` (prisma generate), `db:migrate` (prisma migrate dev), `build` (tsc), `dev` (tsc --watch).
- Depends on `@prisma/client`; devDeps `prisma`, `typescript`.

### `@kith/api` (apps/api)

- `src/index.ts`: Hono app, `GET /` → `{ message: "hello world" }`. Boots `@hono/node-server` on `process.env.PORT ?? 3000`. Imports `prisma` from `@kith/db` at top level to prove workspace wiring; Prisma client is lazy and won't open a connection until the first query, so this is safe even with no models defined.
- Scripts: `dev` (`tsx watch src/index.ts`), `build` (`tsc`), `start` (`node dist/index.js`).
- Depends on `hono`, `@hono/node-server`, `@kith/db` (workspace:*); devDeps `tsx`, `typescript`, `@types/node`.

### Root

- `package.json` (private): scripts `dev` / `build` / `lint` / `db:generate` / `db:migrate` all delegate to `turbo run …`. Devdep on `turbo`, `typescript`, `prisma`.
- `pnpm-workspace.yaml`: `apps/*`, `packages/*`.
- `turbo.json`: pipelines for `dev` (persistent, no cache), `build` (depends on `^build`, outputs `dist/**`), `db:generate`.
- `tsconfig.base.json`: strict, `target: "ES2022"`, `module: "NodeNext"`, `moduleResolution: "NodeNext"`, `esModuleInterop`, `skipLibCheck`. All packages set `"type": "module"` in their `package.json`; relative imports in source files use explicit `.js` extensions (NodeNext requirement). Per-package tsconfigs extend the base.
- `.env.example`: `DATABASE_URL="postgresql://user:password@localhost:5432/kith?schema=public"`.
- `.gitignore`: `node_modules`, `.env`, `dist`, `.turbo`, `*.log`.

## Endpoint

```
GET /  →  200  {"message":"hello world"}
```

That's it. No other routes, no middleware beyond Hono defaults.

## How to run (post-install)

1. `pnpm install`
2. Copy `.env.example` → `.env` and set `DATABASE_URL`
3. `pnpm db:generate` (generates Prisma client; no migration needed since no models)
4. `pnpm dev` → API on `http://localhost:3000`

`curl http://localhost:3000` returns the hello payload.

## Out of scope

- Any Prisma models (intentionally empty schema)
- Auth, logging, error middleware, CORS config
- Tests (no logic to test yet — add when first real route lands)
- CI, Dockerfile, deploy config
- A web app workspace
