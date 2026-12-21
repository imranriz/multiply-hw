import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { db } from "./db/client";
import { transactionsTable } from "./db/schema";
import { seedDatabase } from "./db/seed";
import { trpcServer } from "@hono/trpc-server";
import { cors } from "hono/cors";
import { appRouter } from "./routers";
import { startDriftMonitor } from "./monitor/drift";

export function createServer() {
  const app = new Hono();
  app.use("/trpc/*", cors({ origin: "http://localhost:3000" }));
  app.use("/trpc/*", trpcServer({ router: appRouter }));
  app.get("/health", async (c) =>
    c.json({ ok: true, transactions: await db.$count(transactionsTable) }));
  return app;
}

await seedDatabase();
startDriftMonitor();

serve({ fetch: createServer().fetch, port: 4000 });
console.log("api on http://localhost:4000");