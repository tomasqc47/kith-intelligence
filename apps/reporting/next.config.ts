import type { NextConfig } from "next";
import path from "node:path";

// The Prisma client used by this app (@meridian/reporting) generates its query
// engine to packages/reporting/src/generated/client. Next.js traces the client
// JS but not the dynamically-loaded native engine binary, so route handlers
// that hit the DB at request time (e.g. /api/chat) fail on Vercel with
// "could not locate the Query Engine for runtime rhel-openssl-3.0.x".
// Force the engine (.node) to be included in those serverless functions.
// The bundled client searches `<cwd>/src/generated/client` at runtime
// (i.e. apps/reporting/src/generated/client), so the install step copies the
// engine there and we trace it from that app-relative location.
const prismaEngine = ["src/generated/client/*.node"];

const nextConfig: NextConfig = {
  // Monorepo: trace from the workspace root so files in ../../packages are includable.
  outputFileTracingRoot: path.join(__dirname, "../../"),
  outputFileTracingIncludes: {
    "/api/chat": prismaEngine,
    "/api/**": prismaEngine,
    "/map": prismaEngine,
    "/**": prismaEngine,
  },
};

export default nextConfig;
