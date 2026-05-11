import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { prisma } from "@kith/db";
import { importRouter } from "./routes/import.js"; // ← ADD THIS

void prisma;

const app = new Hono();

app.get("/", (c) => c.json({ message: "hello world" }));
app.route("/import", importRouter); // ← ADD THIS

const port = Number(process.env.PORT ?? 3000);
serve({ fetch: app.fetch, port }, (info) => {
  console.log(`API listening on http://localhost:${info.port}`);
  console.log(`Import endpoint ready at http://localhost:${info.port}/import/xlsx`); // ← ADD THIS
});