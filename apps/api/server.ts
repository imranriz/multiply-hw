import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { db } from "./db/client";
import { transactionsTable } from "./db/schema";
import { seedDatabase } from "./db/seed";

export function createServer() {
  const app = new Hono();
  app.get("/health", async (c) => {
    const transactions = await db.$count(transactionsTable);
    return c.json({ ok: true, transactions });
  });
  return app;
}

await seedDatabase();

serve({ fetch: createServer().fetch, port: 4000 });
console.log("api on http://localhost:4000");