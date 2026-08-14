import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { prisma } from "@meridian/db";
import { requireAuth } from "./auth.js";
import { importRouter } from "./routes/import.js";
import { etlRouter } from "./routes/etl.js";


void prisma;

const app = new Hono();

app.use(
  "*",
  cors({
    origin: ["http://localhost:3001", "http://localhost:3002"],
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  })
);

// Public health check; everything else requires a bearer secret.
app.get("/", (c) => c.json({ message: "hello world" }));

app.use("*", requireAuth);
app.route("/import", importRouter);
app.route("/etl", etlRouter);


const port = Number(process.env.PORT ?? 3000);
// On Vercel the Hono app runs as a serverless function via the default export below.
// Only start the standalone Node server when running locally (e.g. `pnpm dev`).
if (!process.env.VERCEL) {
  serve({ fetch: app.fetch, port }, (info) => {
    console.log(`API listening on http://localhost:${info.port}`);
    console.log(`Import endpoint ready at http://localhost:${info.port}/import/xlsx`);
  });
}

export default app;