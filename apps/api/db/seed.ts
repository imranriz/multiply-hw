/**
 * Seed: runs once, when the transactions table is empty.
 *   1. The LLM invents a plausible "sales world" (reps, regions, customers,
 *      typical deal sizes). It is cached in sales-world.json and committed,
 *      so reviewers get the same data without an API call.
 *   2. Code generates ~500 transactions from that world with a fixed random
 *      seed, so rows are reproducible.
 * Ambiguity is planted on purpose (two reps named John; "Westfield Corp" next
 * to the "West" region) to exercise the agent's confidence and learning.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Region } from "@multiply/shared";
import { randomLcg, randomLogNormal } from "d3-random";
import { z } from "zod";
import { createLlmClient } from "../llm/client";
import { toMinorUnits } from "../money";
import { db } from "./client";
import { transactionsTable } from "./schema";

type TransactionRow = typeof transactionsTable.$inferInsert;

const ROW_COUNT = 500;
const HISTORY_DAYS = 90;
const DEAL_SPREAD = 0.6; // most deals 0.5x to 2x median
const DAY_MS = 24 * 60 * 60 * 1000;

const SalesWorldSchema = z.object({
	reps: z.array(z.object({ name: z.string(), region: Region, medianDealUsd: z.number() })),
	customers: z.array(z.object({ name: z.string(), region: Region })),
});
export type SalesWorld = z.infer<typeof SalesWorldSchema>;

const WORLD_FILE = fileURLToPath(new URL("./sales-world.json", import.meta.url));

const WORLD_PROMPT = `Invent a plausible US B2B SaaS sales team.
- 8 sales reps across regions West, East, Central, South (2 per region).
  Exactly two reps share the first name John (John Smith, John Doe),
  in different regions.
- 24 customer companies, each in one region. One must be named
  "Westfield Corp" and must NOT be in the West region.
- medianDealUsd per rep between 5000 and 80000.`;

export async function generateSalesWorld(): Promise<SalesWorld> {
	if (existsSync(WORLD_FILE)) {
		return SalesWorldSchema.parse(JSON.parse(readFileSync(WORLD_FILE, "utf8")));
	}
	const world = await createLlmClient().generateStructured(
		SalesWorldSchema,
		"You generate realistic sales test data.",
		WORLD_PROMPT,
	);

	const johns = world.reps.filter((rep) => rep.name.startsWith("John "));
	const hasWestfield = world.customers.some((c) => c.name === "Westfield Corp");
	if (johns.length < 2 || !hasWestfield) {
		throw new Error("World is missing planted ambiguity, run the seed again");
	}
	writeFileSync(WORLD_FILE, JSON.stringify(world, null, 2));
	return world;
}

function pick<T>(items: T[], rng: () => number): T {
	return items[Math.floor(rng() * items.length)]!;
}

export function generateTransactions(world: SalesWorld, rngSeed: number): TransactionRow[] {
	const rng = randomLcg(rngSeed / 2 ** 32); // seeded: same rows every run
	const logNormal = randomLogNormal.source(rng);
	const now = Date.now();
	const rows: TransactionRow[] = [];

	for (let i = 0; i < ROW_COUNT; i++) {
		const rep = pick(world.reps, rng);
		// reps sell mostly to customers in their own region
		const local = world.customers.filter((c) => c.region === rep.region);
		const customer = pick(local.length > 0 ? local : world.customers, rng);
		// mu = ln(median) gives a log-normal centred on the rep's median
		const amountUsd = logNormal(Math.log(rep.medianDealUsd), DEAL_SPREAD)();
		const createdAt = new Date(now - rng() * HISTORY_DAYS * DAY_MS);

		rows.push({
			customerName: customer.name,
			region: rep.region,
			salesRep: rep.name,
			amountMinor: toMinorUnits(Math.round(amountUsd)),
			currency: "USD",
			createdAt: createdAt.toISOString(),
		});
	}
	// insert oldest first, so ids follow time
	return rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

const RNG_SEED = 42; // fixed: every fresh DB gets the same rows

export async function seedDatabase(): Promise<void> {
	const existing = await db.$count(transactionsTable);
	if (existing > 0) return;

	const world = await generateSalesWorld();
	const rows = generateTransactions(world, RNG_SEED);
	db.transaction((tx) => {
		tx.insert(transactionsTable).values(rows).run();
	});
	console.log(`seeded ${rows.length} transactions`);
}
