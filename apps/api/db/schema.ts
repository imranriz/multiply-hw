/**
 * Database schema: two tables.
 *   transactions   the sales data (money in integer cents)
 *   learned_rules  what the chat agent has learned from corrections
 */
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const transactionsTable = sqliteTable(
	"transactions",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		customerName: text("customer_name").notNull(),
		amountMinor: integer("amount_minor").notNull(), // integer cents
		currency: text("currency").notNull(),
		region: text("region").notNull(),
		salesRep: text("sales_rep").notNull(),
		createdAt: text("created_at").notNull(), // ISO, set by server
	},
	(t) => [index("tx_region_idx").on(t.region, t.createdAt)],
);

export const learnedRulesTable = sqliteTable(
	"learned_rules",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		kind: text("kind", { enum: ["alias", "term"] }).notNull(),
		field: text("field"), // null for term rules
		phrase: text("phrase").notNull(), // lowercased: "john"
		value: text("value").notNull(), // must exist in data: "John Smith"
		timesApplied: integer("times_applied").notNull().default(0),
		timesConfirmed: integer("times_confirmed").notNull().default(0),
		timesOverridden: integer("times_overridden").notNull().default(0),
		retired: integer("retired", { mode: "boolean" }).notNull().default(false),
		createdAt: text("created_at").notNull(),
	},
	(t) => [uniqueIndex("rule_phrase_idx").on(t.kind, t.field, t.phrase)],
);
