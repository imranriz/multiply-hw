/**
 * Transaction schemas: one zod definition validates the form in the browser,
 * the API input, and the rows read back from the DB.
 * Users type dollars (amount); storage uses integer cents (amountMinor).
 */
import { z } from "zod";

export const CurrencyCode = z.enum(["USD"]);
export type CurrencyCode = z.infer<typeof CurrencyCode>;

export const Region = z.enum(["West", "East", "Central", "South"]);
export type Region = z.infer<typeof Region>;

const hasAtMostTwoDecimals = (n: number) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;

export const NewTransactionSchema = z.object({
	customerName: z.string().trim().min(1),
	amount: z.number().positive().refine(hasAtMostTwoDecimals, "Max 2 decimals"),
	currency: CurrencyCode,
	region: Region,
	salesRep: z.string().trim().min(1),
});
export type NewTransaction = z.infer<typeof NewTransactionSchema>;

export const TransactionSchema = NewTransactionSchema.omit({
	amount: true,
}).extend({
	id: z.number().int(),
	amountMinor: z.number().int(),
	createdAt: z.iso.datetime(),
});
export type Transaction = z.infer<typeof TransactionSchema>;

export const TransactionFiltersSchema = z.object({
	salesRep: z.string().optional(),
	region: Region.optional(),
	customerName: z.string().optional(),
	dateFrom: z.iso.date().optional(),
	dateTo: z.iso.date().optional(),
	minAmountMinor: z.number().int().optional(),
	maxAmountMinor: z.number().int().optional(),
	sort: z.enum(["date_desc", "amount_desc", "amount_asc"]).optional(),
});
export type TransactionFilters = z.infer<typeof TransactionFiltersSchema>;
