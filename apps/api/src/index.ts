import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { prisma } from "@kith/db";

void prisma;

const app = new Hono();

app.get("/", (c) => c.json({ message: "hello world" }));

const port = Number(process.env.PORT ?? 3000);
serve({ fetch: app.fetch, port }, (info) => {
  console.log(`API listening on http://localhost:${info.port}`);
});
