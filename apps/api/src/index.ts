import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { prisma } from "@kith/db";
import { importRouter } from "./routes/import.js";

void prisma;

const app = new Hono();

app.use(
  "*",
  cors({
    origin: ["http://localhost:3001", "http://localhost:3002"],
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type"],
  })
);

app.get("/", (c) => c.json({ message: "hello world" }));
app.route("/import", importRouter);

const port = Number(process.env.PORT ?? 3000);
serve({ fetch: app.fetch, port }, (info) => {
  console.log(`API listening on http://localhost:${info.port}`);
  console.log(`Import endpoint ready at http://localhost:${info.port}/import/xlsx`);
});