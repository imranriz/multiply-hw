# Real-time sales analytics with a learning chat agent

Live sales dashboard with a chat box. It can answer for transactions in plain
English, you can correct it when it guesses wrong, and it remembers. It also shows a drift insight when a new deal moves the average deal size in a region.

Demo Video: `docs/multiply-demo-captioned.mp4`.

## The problem and who it's for

The user is a sales manager. They want three things from a dashboard: where
revenue is coming from, who is driving it, and when something changes. Today
that means filter dropdowns that need exact names, and noticing a shift only if
they happen to be looking at the right chart.

So the dashboard would do:

- let them ask the way they talk ("john's deals in the west") instead of
  picking exact values from dropdowns,
- never show the wrong numbers quietly: if "john" could mean two people, it ask,
- stop asking the same question twice once it has been answered,
- tell them when a region's deals suddenly look different, without being asked.


## Setup

```bash
pnpm install
echo "ANTHROPIC_API_KEY=sk-ant-..." > apps/api/.env
pnpm dev                       # web on :3000, api on :4000
```

- The first run seeds about 500 transactions. The LLM-generated "sales world"
  is committed in `apps/api/db/sales-world.json`, so seeding needs no API call.
- Chat and the insight wording need the key. The default model is Haiku; set
  `LLM_MODEL=claude-opus-5-5` in `apps/api/.env` for a bigger one.
- To reset the data, stop the app, `rm -rf apps/api/data`, run `pnpm dev`.

| Command                            | What it does                                           |
| ---------------------------------- | ------------------------------------------------------ |
| `pnpm --filter @multiply/api test` | 26 unit tests (resolver, confidence, drift, analytics) |
| `pnpm --filter @multiply/api eval` | 20 labeled chat queries through the real LLM (20/20)   |
| `pnpm -r typecheck`                | strict TypeScript in all packages                      |
| `pnpm exec biome check .`          | format and lint                                        |

### Demo script

1. Open two dashboard windows and `/transactions/new` in a third.
2. Create a deal. Both dashboards update tiles, charts and table without a refresh.
3. Ask "show me john's deals". Two reps match, so it asks (red, 50%) with buttons.
4. Click John Smith. It filters and says it learned that "john" means John Smith.
5. Ask again. The rule applies itself (amber, 85%, "Is that right?"). Say "yes"
   and trust goes to 90%, so the next time it just runs (green).
6. Create a deal around 3x the region's recent average. An insight card shows up
   in every open dashboard.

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

A new transaction goes: form -> `transactions.create` -> insert commits -> the
bus publishes `transaction.created` and `analytics.updated` -> SSE stream ->
every open tab. The drift monitor listens on the same bus and may publish an
`agent.insight`.

The chat agent is a fixed 5-step pipeline, not an autonomous loop:

| Step          | Who  | Does                                                                 |
| ------------- | ---- | -------------------------------------------------------------------- |
| 1. parse      | LLM  | classifies the message and copies the user's words out as mentions   |
| 2. resolve    | code | turns mentions into values that exist in the data, or a learned rule |
| 3. confidence | code | the weakest filter decides: run, flag or ask                         |
| 4. execute    | code | runs the typed filter (skipped on ask)                               |
| 5. learn      | code | button choices and "no, I meant..." become rules                     |

The LLM never writes SQL and never picks a database value. Everything after
step 1 is plain code with tests, and every threshold sits in `apps/api/config.ts`.

## Agent design

I think of the backend as two agents that share one memory and one event bus.

**The chat agent** runs a loop of understand, ground, decide, act, learn:

| Stage      | Where                 | What makes it agentic                                                    |
| ---------- | --------------------- | ------------------------------------------------------------------------ |
| Understand | `agent/parse.ts`      | turns free text into a typed intent, and tells a query from a correction |
| Ground     | `agent/resolve.ts`    | checks every word against the real data and its own memory before acting |
| Decide     | `agent/confidence.ts` | chooses to act silently, act and check, or stop and ask                  |
| Act        | `agent/execute.ts`    | runs the query through a whitelist, never raw SQL                        |
| Learn      | `agent/memory.ts`     | turns a correction into a rule, then keeps score on whether it holds up  |

Agent knows how sure it is, via confidence and that
the certainty changes with experience. A learned rule starts out "check with
me" (85%), earns "just do it" (90%+) after a confirmation, and gets retired if
the user keeps overriding it. 

Memory that can lose trust is what stops a
learning system from confidently repeating its mistakes.

**The monitor agent** (`monitor/drift.ts`) has no user prompt at all. It
watches every committed transaction, decides with fixed rules whether the
change matters, and only then asks the LLM to write one sentence. It acts on its
own, but code decides when.

The LLM sits on purpose at the edges where language is the problem
(reading a message, wording an insight). Decisions that need to be right every
time, and explainable afterwards, stay in code. The eval (`apps/api/evals`) is
the feedback loop on the language part: 20 labeled queries run through the real
model after every change.

## UI Visitbility

- Show the reading before the results. The chip ("Reading as: Sales Rep =
  John Smith, 85%") sits above the answer, so a wrong guess is visible at a
  glance instead of hidden in the numbers.
- Buttons, not retyping. When it asks, the options are buttons. One click
  answers the question and teaches the rule.
- Flag does not block. In the middle band it runs and asks "Is that right?"
  afterwards, so the user is never stuck waiting on a likely-right answer.
- The memory is visible and editable. "What the agent learned" lists every
  rule with its trust, and any rule can be deleted. Users trust a system more
  when they can see and undo what it learned.
- Insights arrive in the chat, where the user is already looking, not as a
  toast that disappears.
- Tiles stay global, the table follows the filter. The headline numbers
  don't jump around while someone explores one rep's deals.


## Key decisions and trade-offs

For each choice: what I compared, and why I went the way I did.

### Rules in code vs. LLM

| Decision                  | If the LLM does it                                     | Code does it (chosen)                        |
| ------------------------- | ------------------------------------------------------ | -------------------------------------------- |
| Which value "john" means  | can invent or misspell values                          | only values that exist in the data           |
| Confidence                | self-reported, poorly calibrated                       | computed per filter, explainable             |
| Is this drift noteworthy? | inconsistent between runs                              | fixed rules with unit tests                  |
| Running the query         | text-to-SQL: injection risk, plausible but wrong joins | typed intent mapped to a whitelist of fields |

The upside is predictable behaviour I can test, no path from a chat message into
SQL, and one cheap LLM call per message. The cost is flexibility: a new kind of
question ("compare reps by quarter") needs a new intent type in the schema. I
think that's the right trade for a dashboard where a wrong number is worse than a
missing feature. The LLM still does the parts that really are language problems:
reading the message, wording an insight, inventing a believable seed world.

### Fixed pipeline vs. tool-calling agent loop

I went with the fixed pipeline. It is predictable, costs one LLM call per
message, and each step can be tested alone, so when something goes wrong it's
easy to see where. An agent loop with tools (search reps, run query, ask user)
is more flexible, but slower, more expensive and harder to test. Filtering
transactions isn't open-ended enough to need it.

### When the chat ask vs. runs automatically

| Action       | When                                              | Example                                 |
| ------------ | ------------------------------------------------- | --------------------------------------- |
| run (green)  | every filter scores 0.9 or more                   | "maria" -> Maria Lopez (only one Maria) |
| flag (amber) | weakest filter between 0.7 and 0.9                | "west coast" -> West; new learned rules |
| ask (red)    | below 0.7, no match, or two candidates within 0.1 | "john" -> Smith or Doe                  |

The rule of thumb: ask only when a wrong guess would show wrong data the user
might not notice. Flag still runs, it just invites a check, so it doesn't block.
I'd rather it ask once too often than quietly show the wrong John's numbers.

Scores come from how the word matched (exact, whole word, contains, prefix,
typo) instead of one fuzzy number. Each tier maps to an action, and the chip can
say why ("from 'west coast'"). I looked at Fuse.js, but it gives one opaque
score that's hard to map to actions or explain. With thousands of values or
full-text search it would be the better pick.

### Learned memory: table vs. vector store vs. markdown file

| Option         | Verdict      | Reason                                                                                         |
| -------------- | ------------ | ---------------------------------------------------------------------------------------------- |
| Table (chosen) | use          | exact lookups, safe counters, checked against real data, easy to list and delete in the UI     |
| Vector store   | skip for now | aliases need exact matches; nearest-neighbour can return a close but wrong rule; extra service |
| Markdown file  | skip         | no querying, unsafe concurrent writes, no validation, grows the prompt                         |

There is one `learned_rules` table with a `kind` (alias or term) and counters:
`times_applied`, `times_confirmed`, `times_overridden`, `retired`. A rule can
only point at a value that exists in the data. Trust starts at 0.85 (flag),
goes up 0.05 per confirm and down 0.15 per override, and three overrides retire
the rule. So a bad lesson fades out instead of sticking around forever.

If unusual phrasings pile up, the next step is a confirmed-examples table with
an embedding column in the same database. I didn't pick fine-tuning (too little
data, slow, impossible to inspect) or prompt-rewriting memory (rules drift
silently and the prompt keeps growing).

### Drift detection

The metric is average deal size by region, in USD.

| Metric                           | Pro                                                      | Con                                |
| -------------------------------- | -------------------------------------------------------- | ---------------------------------- |
| Avg deal size by region - chosen | a sales manager acts on it | skewed by outliers |
| Total revenue                    | simple                                                   | only ever goes up                  |
| Revenue share by rep             | shows concentration                                      | less intuitive                     |
| Region revenue share             | simple                                                   | moves too slowly to demo           |

An alert goes out only if every rule passes (values in `config.ts`, `DRIFT_RULES`):

| Rule           | Value                                       | Why                                        |
| -------------- | ------------------------------------------- | ------------------------------------------ |
| Enough history | 10 earlier deals in the region              | small samples are noise                    |
| Big move       | window average changes 10% or more          | smaller moves aren't worth interrupting    |
| Clear outlier  | robust z-score of 2.5 or more (median, MAD) | separates real outliers from normal spread |
| Not repetitive | one alert per region per 2 minutes          | avoids alert fatigue                       |

Median and MAD instead of mean and standard deviation, because deal sizes are
skewed: a few big deals would inflate the baseline and hide the next outlier.
A rolling window of the last 10 deals instead of all time, because with about
125 deals per region no single deal could move the all-time average by 10%.

Code decides and the LLM only rewords a sentence built from numbers code already
computed. If the LLM call fails, the plain template goes out, so an alert is
never lost. To be honest about it, these values are tuned so the demo can
trigger an alert. In production I'd use a longer window, a stricter threshold
and a longer cooldown, and add CUSUM to catch slow drift that no single deal
triggers.

### Seeding

| Option                                              | Pro                         | Con                        |
| --------------------------------------------------- | --------------------------- | -------------------------- |
| LLM writes every row                                | simple                      | slow, costly, inconsistent |
| LLM writes the world, code writes the rows (chosen) | believable and reproducible | one extra step             |
| Faker only                                          | fast                        | doesn't meet "use an LLM"  |

The seed plants ambiguity on purpose (two reps named John, and "Westfield Corp"
next to the "West" region) so there is something to ask about and learn from.

### Platform choices

| Area         | Chosen                                       | Over                           | Why                                                     |
| ------------ | -------------------------------------------- | ------------------------------ | ------------------------------------------------------- |
| Live updates | SSE via tRPC subscription                    | WebSockets, polling            | data flows one way; simpler; reconnects on its own      |
| Database     | SQLite + Drizzle                             | Postgres                       | no Docker, one command; one writer is fine here         |
| Analytics    | computed on the server, pushed as a snapshot | computed in each browser       | one source of truth; the browser just renders           |
| Money        | integer cents                                | floats                         | totals add up exactly; converted only in `money.ts`     |
| Validation   | one shared zod schema per contract           | separate types per layer       | form, API and LLM output are checked by the same schema |
| Interfaces   | only `EventBus` and `LlmClient`              | repository layer, DI container | the two parts most likely to be swapped                 |


## Claude Usage

I used Claude Code throughout, in a few distinct roles. While building, it
worked under a pairing agreement: it proposed one file at a time with the
reasoning, and I wrote, ran and checked everything.

| Phase     | How I used Claude                                                                    | Where my judgment came in                                                                 |
| --------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Research  | compared how production agents learn from corrections, drift methods, memory storage | picked one table over vectors and markdown; cut the few-shot store and interaction log    |
| Planning  | turned the research into a folder layout, function names and a 12-step build order   | fixed the order (schemas first, agent last) and what to cut if time ran short             |
| Building  | pair programmer: one file at a time, I ran every command and reported back           | USD only, Haiku for dev, a library RNG over a hand-written one, tiered matching over Fuse |
| Debugging | read my pulled code, reproduced issues in a real browser, ran checks                 | decided which fixes to keep; lowered drift thresholds after looking at real numbers       |
| Quality   | wrote the eval, ran Biome, recorded the demo, cleaned up prose                       | rejected changes that passed lint but broke behaviour                                     |

## Assumptions and limitations

- US only: regions West, East, Central and South, currency USD. The currency
  field is there as required; multi-currency would add a rate table in `money.ts`.
- Single user, single server. Learned rules are global, and chat sessions, the
  drift cooldown and the event bus live in memory and reset on restart.
- Insights only reach tabs that are open at the time. They aren't stored, so a
  tab opened later won't show old ones.
- One value per field. "John or Maria" picks one; there are no OR queries.
- Filters only, no aggregate questions like "compare reps by quarter".
- Term rules ("big deals" means over $50k) are supported by the table and the
  prompt, but nothing creates them from chat yet. Only aliases are learned.
- The table shows up to 200 rows, with no pagination.
- The drift thresholds are tuned for the demo.
- Out of scope: auth, per-user memory, a few-shot example store, vector search,
  CUSUM and a multi-server event bus.

## Next steps

- Redis or Postgres LISTEN/NOTIFY behind `EventBus` for more than one server.
- Per-user rules, promoted to global after repeated confirmation.
- A confirmed-examples table with embeddings for unusual phrasings.
- Aggregate intents (group by rep, region, month).

