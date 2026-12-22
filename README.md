# Real-time sales analytics with a learning chat agent

Live sales dashboard with a chat box. Ask for transactions in plain English,
correct it when it guesses wrong, and it remembers. It also posts a drift
insight when a new deal moves the average deal size in a region.

Demo video: `docs/multiply-demo-captioned.mp4`.

## The problem and who it's for

The user is a sales manager who wants to know where revenue comes from, who
drives it, and when something changes. Today that means dropdowns that need
exact names, and spotting a shift only if they happen to look at the right chart.

So the dashboard should:

- let them ask the way they talk ("john's deals in the west"),
- never show wrong numbers quietly: if "john" could mean two people, it asks,
- not ask the same question twice once it has been answered,
- tell them when a region's deals suddenly look different, without being asked.

## Setup

```bash
pnpm install
echo "ANTHROPIC_API_KEY=sk-ant-..." > apps/api/.env
pnpm dev                       # web on :3000, api on :4000
```

- The first run seeds about 500 transactions from the committed LLM-generated
  world (`apps/api/db/sales-world.json`), so seeding needs no API call.
- Chat and insight wording need the key. Default model is Haiku; set
  `LLM_MODEL=claude-opus-5-5` in `apps/api/.env` for a bigger one.
- Reset data: stop the app, `rm -rf apps/api/data`, run `pnpm dev`.

| Command                            | What it does                                           |
| ---------------------------------- | ------------------------------------------------------ |
| `pnpm --filter @multiply/api test` | 26 unit tests (resolver, confidence, drift, analytics) |
| `pnpm --filter @multiply/api eval` | 20 labeled chat queries through the real LLM (20/20)   |
| `pnpm -r typecheck`                | strict TypeScript in all packages                      |
| `pnpm exec biome check .`          | format and lint                                        |

### Demo script

1. Open two dashboard windows and `/transactions/new` in a third.
2. Create a deal. Both dashboards update without a refresh.
3. Ask "show me john's deals". Two reps match, so it asks (red, 50%).
4. Click John Smith. It filters and learns that "john" means John Smith.
5. Ask again: the rule applies itself (amber, 85%). Say "yes" and next time it
   just runs (green, 90%).
6. Create a deal around 3x the region's recent average. A drift insight shows
   up in every open dashboard.

## Technical approach

```
apps/web         Next.js + Tailwind. UI only; renders server data.
apps/api         Hono + tRPC + SQLite (Drizzle)
  transactions/  create, list
  analytics/     one AnalyticsSnapshot computed on the server
  events/        EventBus interface, in-process implementation
  agent/         parse -> resolve -> confidence -> execute -> learn
  monitor/       drift detection on each new transaction
  llm/           one thin client, used in exactly 3 places
packages/shared  zod schemas shared by web, API and LLM output
```

A new transaction: form -> `transactions.create` -> insert commits -> bus
publishes `transaction.created` and `analytics.updated` -> SSE -> every open
tab. The drift monitor listens on the same bus and may publish `agent.insight`.

The chat agent is a fixed 5-step pipeline, not an autonomous loop:

| Step          | Who  | Does                                                |
| ------------- | ---- | --------------------------------------------------- |
| 1. parse      | LLM  | classifies the message, copies the user's words out |
| 2. resolve    | code | maps words to values in the data, or a learned rule |
| 3. confidence | code | the weakest filter decides: run, flag or ask        |
| 4. execute    | code | runs the typed filter (skipped on ask)              |
| 5. learn      | code | button choices and "no, I meant..." become rules    |

The LLM never writes SQL or picks a database value. Every threshold is in
`apps/api/config.ts`.

## Agent design

The backend is two agents sharing one memory and one event bus.

**The chat agent** loops through understand, ground, decide, act, learn:

| Stage      | Where                 | What it does                                            |
| ---------- | --------------------- | ------------------------------------------------------- |
| Understand | `agent/parse.ts`      | free text to a typed intent; query vs. correction       |
| Ground     | `agent/resolve.ts`    | checks every word against real data and its own memory  |
| Decide     | `agent/confidence.ts` | act silently, act and check, or stop and ask            |
| Act        | `agent/execute.ts`    | runs the query through a whitelist, never raw SQL       |
| Learn      | `agent/memory.ts`     | turns corrections into rules and tracks if they hold up |

Its confidence changes with experience: a learned rule starts at "check with
me" (85%), becomes "just do it" (90%+) after a confirmation, and is retired if
the user keeps overriding it. Memory that can lose trust stops it from
confidently repeating mistakes.

**The monitor agent** (`monitor/drift.ts`) has no user prompt. It watches every
new transaction, decides with fixed rules whether the change matters, and only
then asks the LLM to write one sentence.

The LLM handles language (reading messages, wording insights); decisions that
must be right and explainable stay in code. The eval (`apps/api/evals`) checks
the language part: 20 labeled queries through the real model.

## UI choices

- The reading shows before the results ("Reading as: Sales Rep = John Smith,
  85%"), so a wrong guess is visible at a glance.
- When it asks, options are buttons. One click answers and teaches the rule.
- Flag doesn't block: it runs, then asks "Is that right?"
- "What the agent learned" lists every rule with its trust; any rule can be
  deleted.
- Insights arrive in the chat, where the user is already looking.
- Tiles stay global while the table follows the filter.

## Key decisions and trade-offs

### Rules in code vs. LLM

| Decision                  | If the LLM does it                       | Code does it (chosen)                 |
| ------------------------- | ---------------------------------------- | ------------------------------------- |
| Which value "john" means  | can invent or misspell values            | only values that exist in the data    |
| Confidence                | self-reported, poorly calibrated         | computed per filter, explainable      |
| Is this drift noteworthy? | inconsistent between runs                | fixed rules with unit tests           |
| Running the query         | text-to-SQL: injection risk, wrong joins | typed intent mapped to allowed fields |

Predictable, testable, safe, and one cheap LLM call per message. The cost: a new
kind of question ("compare reps by quarter") needs a new intent type. For a
dashboard, a wrong number is worse than a missing feature.

### Fixed pipeline vs. tool-calling agent loop

The pipeline is predictable, costs one LLM call, and each step can be tested
alone. A tool loop is more flexible but slower, costlier and harder to test, and
filtering transactions isn't open-ended enough to need it.

### When the chat asks vs. runs automatically

| Action       | When                                              | Example                                 |
| ------------ | ------------------------------------------------- | --------------------------------------- |
| run (green)  | every filter scores 0.9 or more                   | "maria" -> Maria Lopez (only one Maria) |
| flag (amber) | weakest filter between 0.7 and 0.9                | "west coast" -> West; new learned rules |
| ask (red)    | below 0.7, no match, or two candidates within 0.1 | "john" -> Smith or Doe                  |

Ask only when a wrong guess would show wrong data the user might not notice.
Scores come from how the word matched (exact, whole word, contains, prefix,
typo), so the chip can say why. Fuse.js gives one opaque score that is harder
to map to actions; it would win with thousands of values.

### Learned memory: table vs. vector store vs. markdown file

| Option         | Verdict      | Reason                                                          |
| -------------- | ------------ | --------------------------------------------------------------- |
| Table (chosen) | use          | exact lookups, safe counters, validated, easy to list/delete    |
| Vector store   | skip for now | aliases need exact matches; nearest match can be the wrong rule |
| Markdown file  | skip         | no querying, unsafe writes, no validation, grows the prompt     |

One `learned_rules` table with counters for applied, confirmed and overridden.
A rule may only point at a value in the data. Trust starts at 0.85, +0.05 per
confirm, -0.15 per override; three overrides retire it. Next step if phrasings
pile up: a confirmed-examples table with embeddings in the same database.

### Drift detection

The metric is average deal size by region (USD).

| Metric                           | Pro                        | Con                |
| -------------------------------- | -------------------------- | ------------------ |
| Avg deal size by region (chosen) | a sales manager acts on it | skewed by outliers |
| Total revenue                    | simple                     | only ever goes up  |
| Revenue share by rep             | shows concentration        | less intuitive     |
| Region revenue share             | simple                     | moves too slowly   |

An alert goes out only if every rule passes (`DRIFT_RULES` in `config.ts`):

| Rule           | Value                                       | Why                                        |
| -------------- | ------------------------------------------- | ------------------------------------------ |
| Enough history | 10 earlier deals in the region              | small samples are noise                    |
| Big move       | window average changes 10% or more          | smaller moves aren't worth interrupting    |
| Clear outlier  | robust z-score of 2.5 or more (median, MAD) | separates real outliers from normal spread |
| Not repetitive | one alert per region per 2 minutes          | avoids alert fatigue                       |

- Median and MAD, because deal sizes are skewed and one old giant deal would
  hide the next outlier.
- Last 10 deals, because one deal can't move a 125-deal average by 10%.
- Code decides; the LLM only words the sentence, with a template if it fails.
- Values are tuned for the demo. Production would be stricter, plus CUSUM for
  slow drift.

### Seeding

| Option                                              | Pro                         | Con                        |
| --------------------------------------------------- | --------------------------- | -------------------------- |
| LLM writes every row                                | simple                      | slow, costly, inconsistent |
| LLM writes the world, code writes the rows (chosen) | believable and reproducible | one extra step             |
| Faker only                                          | fast                        | doesn't meet "use an LLM"  |

Ambiguity is planted on purpose (two Johns; "Westfield Corp" next to "West").

### Platform choices

| Area         | Chosen                             | Over                           | Why                                       |
| ------------ | ---------------------------------- | ------------------------------ | ----------------------------------------- |
| Live updates | SSE via tRPC subscription          | WebSockets, polling            | one-way data; simpler; auto-reconnect     |
| Database     | SQLite + Drizzle                   | Postgres                       | no Docker, one command                    |
| Analytics    | server snapshot                    | computed in each browser       | one source of truth                       |
| Money        | integer cents                      | floats                         | totals add up exactly                     |
| Validation   | one shared zod schema per contract | separate types per layer       | form, API and LLM output checked the same |
| Interfaces   | only `EventBus` and `LlmClient`    | repository layer, DI container | the two parts likely to be swapped        |

## One thing the agent got wrong

The first eval run scored 18/20. "west region" was flagged instead of run (the
extra word "region" made it a partial match), and "golden gate deals" found
nothing (a partial company name matched no tier). The resolver now drops filler
words and treats a mention whose words all appear in a value as a whole-word
match. Both became unit tests; the eval is 20/20.

## Claude usage

I used Claude Code throughout. While building, it proposed one file at a time
with the reasoning, and I wrote, ran and checked everything.

| Phase     | How I used Claude                                        | Where my judgment came in                                 |
| --------- | -------------------------------------------------------- | --------------------------------------------------------- |
| Research  | how agents learn from corrections, drift methods, memory | one table over vectors; cut the few-shot store            |
| Planning  | folder layout, function names, 12-step build order       | order (schemas first, agent last), what to cut            |
| Building  | pair programmer, one file at a time                      | USD only, Haiku for dev, tiered matching over Fuse        |
| Debugging | reproduced issues in a real browser, ran checks          | lowered drift thresholds after looking at real numbers    |
| Quality   | wrote the eval, ran Biome, recorded the demo             | rejected lint fixes that passed checks but broke behavior |

## Assumptions and limitations

- US only: regions West, East, Central, South; currency USD.
- Single user, single server: rules are global; sessions, drift cooldown and the
  event bus are in memory.
- Insights reach only tabs open at the time; they aren't stored.
- One value per field ("John or Maria" picks one); filters only, no aggregates.
- Term rules ("big deals" means over $50k) are supported but not yet created
  from chat.
- The table shows up to 200 rows, no pagination.

## Next steps

- Redis or Postgres LISTEN/NOTIFY behind `EventBus` for more than one server.
- Per-user rules, promoted to global after repeated confirmation.
- A confirmed-examples table with embeddings for unusual phrasings.
- Aggregate intents (group by rep, region, month).

## Points to focus on in the review

1. `agent/resolve.ts` and `agent/confidence.ts`: word to value, and run/flag/ask.
2. `agent/memory.ts`: rule validation, trust and retirement.
3. `monitor/drift.ts`: the alert rules; code decides, the LLM only words it.
4. `config.ts`: every threshold in one place, each with its reason.
5. Event flow: publish after commit, one SSE stream, one shared connection per tab.
