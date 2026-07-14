import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { AUTH_COOKIE, verifySessionToken } from "@/lib/auth";

// Server-side pass-through to the Hono API. The browser only ever talks to
// this route with its session cookie; the API bearer secret stays on the
// server and never ships in client JS.

const API_URL =
  process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

const ALLOWED_ENDPOINTS: Record<string, "GET" | "POST"> = {
  "import/xlsx": "POST",
  "etl/trigger": "POST",
  "etl/status": "GET",
};

async function forward(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  if (!verifySessionToken(req.cookies.get(AUTH_COOKIE)?.value)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { path } = await ctx.params;
  const endpoint = path.join("/");
  if (ALLOWED_ENDPOINTS[endpoint] !== req.method) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const secret = process.env.APP_PASSWORD;
  if (!secret) {
    return NextResponse.json({ error: "Auth not configured" }, { status: 503 });
  }

  const headers: Record<string, string> = { Authorization: `Bearer ${secret}` };
  const contentType = req.headers.get("content-type");
  if (contentType) headers["Content-Type"] = contentType;

  const upstream = await fetch(`${API_URL}/${endpoint}`, {
    method: req.method,
    headers,
    body: req.method === "POST" ? await req.arrayBuffer() : undefined,
  });

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "application/json",
    },
  });
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return forward(req, ctx);
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  return forward(req, ctx);
}
