import { serve } from "@hono/node-server";
import { Hono } from "hono";

export function createServer() {
  const app = new Hono();
  app.get("/health", (c) => c.json({ ok: true }));
  return app;
}

serve({ fetch: createServer().fetch, port: 4000 });
console.log("api on http://localhost:4000");