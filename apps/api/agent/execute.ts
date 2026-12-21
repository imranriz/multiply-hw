/**
 * Execute: maps a parsed intent plus resolved values to a typed DB filter and
 * runs it. The LLM never writes SQL; it only ever reaches the database through
 * this whitelist of fields.
 */
import {
	type QueryIntent,
	Region,
	type ResolvedFilter,
	type Transaction,
	type TransactionFilters,
} from "@multiply/shared";
import { toMinorUnits } from "../money";
import { listTransactions } from "../transactions/service";

export function toDbFilter(intent: QueryIntent, filters: ResolvedFilter[]): TransactionFilters {
	const db: TransactionFilters = {};
	for (const f of filters) {
		if (!f.value) continue;
		// one value per field; "John or Sarah" is out of scope, see README
		if (f.field === "salesRep") db.salesRep = f.value;
		if (f.field === "customerName") db.customerName = f.value;
		if (f.field === "region") db.region = Region.parse(f.value);
		// currency: USD only, nothing to filter
	}
	if (intent.dateFrom) db.dateFrom = intent.dateFrom;
	if (intent.dateTo) db.dateTo = intent.dateTo;
	if (intent.minAmountUsd != null) db.minAmountMinor = toMinorUnits(intent.minAmountUsd);
	if (intent.maxAmountUsd != null) db.maxAmountMinor = toMinorUnits(intent.maxAmountUsd);
	if (intent.sort) db.sort = intent.sort;
	return db;
}

export function executeIntent(
	intent: QueryIntent,
	filters: ResolvedFilter[],
): { filter: TransactionFilters; transactions: Transaction[] } {
	const filter = toDbFilter(intent, filters);
	return { filter, transactions: listTransactions(filter) };
}
