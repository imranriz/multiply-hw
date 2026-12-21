/**
 * Analytics: computed on the server only, as one AnalyticsSnapshot that is
 * pushed to every client after each write (and on connect).
 * The math functions take rows as input, so analytics.test.ts checks them with
 * a fixture and no DB. In-memory aggregation is fine at this size; SQL
 * GROUP BY is the scale path (see README).
 */
import {
	type AnalyticsSnapshot,
	type DailyRevenue,
	Region,
	type RegionRevenue,
	type RepRevenue,
	type Transaction,
	TransactionSchema,
} from "@multiply/shared";
import { db } from "../db/client";
import { transactionsTable } from "../db/schema";

const TOP_REP_COUNT = 5;
const DAILY_WINDOW_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

function total(rows: Transaction[]): number {
	return rows.reduce((sum, row) => sum + row.amountMinor, 0);
}

function average(sum: number, count: number): number {
	return count === 0 ? 0 : Math.round(sum / count);
}

export function revenueByRegion(rows: Transaction[]): RegionRevenue[] {
	return Region.options.map((region) => {
		const inRegion = rows.filter((row) => row.region === region);
		const revenue = total(inRegion);
		return {
			region,
			revenueUsdMinor: revenue,
			dealCount: inRegion.length,
			averageDealUsdMinor: average(revenue, inRegion.length),
		};
	});
}

export function topReps(rows: Transaction[]): RepRevenue[] {
	const byRep = new Map<string, RepRevenue>();
	for (const row of rows) {
		const rep = byRep.get(row.salesRep) ?? {
			salesRep: row.salesRep,
			revenueUsdMinor: 0,
			dealCount: 0,
		};
		rep.revenueUsdMinor += row.amountMinor;
		rep.dealCount += 1;
		byRep.set(row.salesRep, rep);
	}
	return [...byRep.values()]
		.sort((a, b) => b.revenueUsdMinor - a.revenueUsdMinor)
		.slice(0, TOP_REP_COUNT);
}

export function dailyRevenue(rows: Transaction[], now = new Date()): DailyRevenue[] {
	const byDate = new Map<string, number>();
	for (const row of rows) {
		const date = row.createdAt.slice(0, 10); // YYYY-MM-DD, UTC
		byDate.set(date, (byDate.get(date) ?? 0) + row.amountMinor);
	}
	const days: DailyRevenue[] = [];
	for (let i = DAILY_WINDOW_DAYS - 1; i >= 0; i--) {
		const date = new Date(now.getTime() - i * DAY_MS).toISOString().slice(0, 10);
		days.push({ date, revenueUsdMinor: byDate.get(date) ?? 0 });
	}
	return days;
}

export function computeSnapshot(rows: Transaction[], now = new Date()): AnalyticsSnapshot {
	const revenue = total(rows);
	return {
		totalRevenueUsdMinor: revenue,
		transactionCount: rows.length,
		averageDealUsdMinor: average(revenue, rows.length),
		revenueByRegion: revenueByRegion(rows),
		topReps: topReps(rows),
		dailyRevenue: dailyRevenue(rows, now),
		generatedAt: now.toISOString(),
	};
}

// The only DB read here: load every row, then compute.
export function currentSnapshot(): AnalyticsSnapshot {
	const rows = db
		.select()
		.from(transactionsTable)
		.all()
		.map((row) => TransactionSchema.parse(row));
	return computeSnapshot(rows);
}
