/**
 * Transactions service: create and list. Talks to the DB directly (no
 * repository layer). createTransaction publishes events only after the
 * insert has committed, so clients never see a row that does not exist.
 */
import {
	type NewTransaction,
	type Transaction,
	type TransactionFilters,
	TransactionSchema,
} from "@multiply/shared";
import { and, asc, desc, eq, gte, lte, type SQL } from "drizzle-orm";
import { currentSnapshot } from "../analytics/service";
import { db } from "../db/client";
import { transactionsTable as t } from "../db/schema";
import { eventBus } from "../events/bus";
import { toMinorUnits } from "../money";

const LIST_LIMIT = 200; // no pagination in scope, see README

export function createTransaction(input: NewTransaction): Transaction {
	const row = db
		.insert(t)
		.values({
			customerName: input.customerName,
			region: input.region,
			salesRep: input.salesRep,
			currency: input.currency,
			amountMinor: toMinorUnits(input.amount),
			createdAt: new Date().toISOString(), // server sets the date
		})
		.returning()
		.get();

	const transaction = TransactionSchema.parse(row);
	// better-sqlite3 is synchronous: the row is committed at this point
	// publish to eventBus
	eventBus.publish({ type: "transaction.created", transaction });
	eventBus.publish({ type: "analytics.updated", snapshot: currentSnapshot() });
	return transaction;
}

export function listTransactions(filters: TransactionFilters = {}): Transaction[] {
	const conditions: SQL[] = [];
	if (filters.salesRep) conditions.push(eq(t.salesRep, filters.salesRep));
	if (filters.region) conditions.push(eq(t.region, filters.region));
	if (filters.customerName) conditions.push(eq(t.customerName, filters.customerName));
	if (filters.dateFrom) conditions.push(gte(t.createdAt, filters.dateFrom));
	if (filters.dateTo) conditions.push(lte(t.createdAt, `${filters.dateTo}T23:59:59.999Z`));
	if (filters.minAmountMinor != null) conditions.push(gte(t.amountMinor, filters.minAmountMinor));
	if (filters.maxAmountMinor != null) conditions.push(lte(t.amountMinor, filters.maxAmountMinor));

	const order =
		filters.sort === "amount_desc"
			? desc(t.amountMinor)
			: filters.sort === "amount_asc"
				? asc(t.amountMinor)
				: desc(t.createdAt);

	const rows = db
		.select()
		.from(t)
		.where(and(...conditions))
		.orderBy(order)
		.limit(LIST_LIMIT)
		.all();
	return rows.map((row) => TransactionSchema.parse(row));
}
