# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Live sales analytics dashboard with a chat agent that filters transactions
from plain English, shows its confidence, learns from corrections, and posts
drift insights on its own. pnpm monorepo: `apps/api` (Hono + tRPC + SQLite via
Drizzle), `apps/web` (Next.js + Tailwind), `packages/shared` (zod schemas).
See README.md for the product framing and the reasoning behind each decision.

## Commands

```bash
pnpm install
pnpm dev                                   # api :4000 + web :3000 together
pnpm -r typecheck                          # strict TS in all packages
pnpm test                                  # all vitest suites
pnpm --filter @multiply/api exec vitest run agent/resolve.test.ts   # one file
pnpm --filter @multiply/api exec vitest run -t "both Johns"         # one test by name
pnpm --filter @multiply/api eval           # 20 labeled chat queries, real LLM, exits 1 on any FAIL
pnpm --filter @multiply/api eval --only "west"   # subset of eval cases
pnpm exec biome check .                    # format + lint (biome check --write . to apply)
cd apps/api && pnpm exec drizzle-kit generate    # new migration after editing db/schema.ts
```

- `apps/api/.env` needs `ANTHROPIC_API_KEY` (chat, eval, insight wording).
  `LLM_MODEL` overrides the default `claude-haiku-5-5`.
- Migrations run automatically when `db/client.ts` is first imported.
- Reset data: stop the app, `rm -rf apps/api/data`, start again. The seed runs
  only when the transactions table is empty and reuses the committed
  `apps/api/db/sales-world.json`, so no LLM call. Deleting that JSON makes the
  seed call the LLM, and it fails unless the planted ambiguity (two Johns,
  "Westfield Corp" outside West) is present.

## Architecture

**Write path and real-time.** `transactions/service.ts` inserts, then publishes
`transaction.created` and `analytics.updated` on `events/bus.ts` (publish only
after the write commits). `routers/events.ts` is a tRPC SSE subscription: it
sends a snapshot on connect, then every bus event. On the web,
`hooks/useLiveEvents.ts` holds one shared connection per tab; other hooks
register listeners on it rather than opening their own.

**Analytics** are computed only on the server (`analytics/service.ts`) as one
`AnalyticsSnapshot`. The math functions take rows as input (pure, tested
without a DB); `currentSnapshot()` is the only DB read.

**Chat agent** is a fixed pipeline orchestrated by `agent/chat.ts`, not a tool loop:

1. `parse.ts` (the only LLM step) classifies the message as query, correction or
   confirmation and copies the user's words into typed mentions.
2. `resolve.ts` maps mentions to values that exist in the data: learned rule
   first, then tiered string matching (exact, token, contains, prefix, typo),
   searching all fields if the guessed field is weak.
3. `confidence.ts` scores each filter; the weakest decides `run` / `flag` / `ask`.
   Two near-tied candidates always ask.
4. `execute.ts` maps resolved values to a whitelisted `TransactionFilters`
   (the LLM never writes SQL).
5. `memory.ts` stores lessons in the `learned_rules` table with trust stats;
   confirms raise trust, overrides lower it, repeated overrides retire a rule.

Session state (last intent and filters per browser tab) is an in-memory map in
`chat.ts`, keyed by a session id the web creates on first send.

**Drift monitor** (`monitor/drift.ts`) subscribes to the bus. For each new
transaction it compares the region's rolling-window average deal size before and
after, plus a robust z-score (median/MAD); all rules in `DRIFT_RULES` must pass
and a per-region cooldown applies. Code decides; the LLM only rewords a sentence
(a code template is used if it fails). Output goes out as an `agent.insight`
event and renders as a "Drift insight" card in chat.

**Shared contracts** in `packages/shared/schemas` are used for form validation,
API input, DB row parsing and LLM structured output alike. The web imports the
API's `AppRouter` type via `@multiply/api/router` so types are shared across the wire.

## Rules for changes

- The LLM is called only in `agent/parse.ts`, `monitor/drift.ts` (`writeInsight`)
  and `db/seed.ts`. Decisions (resolution, confidence, drift, math) stay in code.
- Every threshold lives in `apps/api/config.ts` with a one-line reason. Keep the
  comment in sync with the value.
- Money is integer cents (`amountMinor`); convert only in `money.ts`. USD only.
- A learned rule may only point at a value that exists in the data (`validateLesson`).
- Routers stay thin: validate with zod, call a service, return.
- Only `EventBus` and `LlmClient` are interfaces; no repository layer or DI.
- After touching `resolve.ts` or `parse.ts`, run the eval as well as the unit
  tests. Unit tests pass a fixed `known` list and no learned rules on purpose.
- Biome's `useExhaustiveDependencies` misfires on effects that use a value only
  as a re-run trigger (`useTransactions`, `ChatPanel`, `LearnedRulesPanel`).
  Keep those dependencies with a `biome-ignore` reason; `--unsafe` fixes removed
  them once and silently broke live updates.
- `apps/web` uses a Next.js version newer than most training data; read
  `apps/web/node_modules/next/dist/docs/` before using unfamiliar APIs (see
  `apps/web/AGENTS.md`).
- No em dashes in code comments, UI text, README or commit messages.
- Git: commit straight to `main`, short one-line messages, no `Co-Authored-By`
  trailer.
