import { createHash, createHmac, timingSafeEqual } from "node:crypto";

// Shared password auth: the user logs in with APP_PASSWORD and receives an
// HMAC-signed, expiring session cookie. AUTH_SECRET signs the cookie so the
// cookie value never reveals the password itself.

export const AUTH_COOKIE = "meridian_auth";

const TOKEN_SCOPE = "meridian-auth-v1";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function sign(expiresAtMs: number, secret: string): string {
  return createHmac("sha256", secret)
    .update(`${TOKEN_SCOPE}.${expiresAtMs}`)
    .digest("hex");
}

export function createSessionToken(): { token: string; maxAge: number } {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  const expiresAtMs = Date.now() + SESSION_TTL_MS;
  return {
    token: `${expiresAtMs}.${sign(expiresAtMs, secret)}`,
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  };
}

export function verifySessionToken(token: string | undefined): boolean {
  const secret = process.env.AUTH_SECRET;
  if (!token || !secret) return false;
  const dot = token.indexOf(".");
  if (dot < 1) return false;
  const expiresAtMs = Number(token.slice(0, dot));
  if (!Number.isFinite(expiresAtMs) || expiresAtMs < Date.now()) return false;
  const given = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(sign(expiresAtMs, secret));
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export function verifyPassword(candidate: string): boolean {
  const expected = process.env.APP_PASSWORD;
  if (!expected) return false;
  // Hash both sides so the comparison is constant-time regardless of length.
  const a = createHash("sha256").update(candidate).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}
