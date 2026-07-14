import { createHash, timingSafeEqual } from "node:crypto";
import type { MiddlewareHandler } from "hono";

// Every route (except the public health check) requires
// `Authorization: Bearer <secret>` where <secret> is one of:
//   - APP_PASSWORD  — the shared app password (used by the importer's
//                     server-side pass-through)
//   - CRON_SECRET   — Vercel sends this automatically on cron invocations
//   - ETL_SECRET    — legacy secret kept for backwards compatibility
// Fails closed: if none of the secrets are configured, everything is 503.

function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export const requireAuth: MiddlewareHandler = async (c, next) => {
  const secrets = [
    process.env.APP_PASSWORD,
    process.env.CRON_SECRET,
    process.env.ETL_SECRET,
  ].filter((s): s is string => Boolean(s));

  if (secrets.length === 0) {
    // Fail closed anywhere that could be production; allow only bare local dev.
    if (process.env.VERCEL || process.env.NODE_ENV === "production") {
      return c.json({ error: "Auth is not configured on the server" }, 503);
    }
    console.warn(
      "[auth] APP_PASSWORD/CRON_SECRET/ETL_SECRET not set — allowing request (local dev only)"
    );
    return next();
  }

  const header = c.req.header("Authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : "";

  if (!token || !secrets.some((secret) => safeEqual(token, secret))) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  await next();
};
