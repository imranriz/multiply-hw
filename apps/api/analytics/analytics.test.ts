import type { Transaction } from "@multiply/shared";
import { describe, expect, it } from "vitest";
import { computeSnapshot } from "./service";

const NOW = new Date("2026-12-20T12:00:00Z");

function makeTx(
	id: number,
	salesRep: string,
	region: Transaction["region"],
	amountMinor: number,
	createdAt: string,
): Transaction {
	return {
		id,
		customerName: "Acme",
		currency: "USD",
		salesRep,
		region,
		amountMinor,
		createdAt,
	};
}

const rows = [
	makeTx(1, "John Smith", "West", 1000, "2026-12-20T09:00:00Z"),
	makeTx(2, "John Smith", "West", 2000, "2026-12-20T10:00:00Z"),
	makeTx(3, "Sarah Lee", "East", 3001, "2026-12-19T10:00:00Z"),
];

describe("computeSnapshot", () => {
	const snapshot = computeSnapshot(rows, NOW);

	it("totals and rounds the average to whole cents", () => {
		expect(snapshot.totalRevenueUsdMinor).toBe(6001);
		expect(snapshot.averageDealUsdMinor).toBe(2000); // 6001 / 3 = 2000.33
	});

	it("reports empty regions as zero, not NaN", () => {
		const south = snapshot.revenueByRegion.find((r) => r.region === "South");
		expect(south).toEqual({
			region: "South",
			revenueUsdMinor: 0,
			dealCount: 0,
			averageDealUsdMinor: 0,
		});
	});

	it("ranks reps by revenue", () => {
		expect(snapshot.topReps.map((r) => r.salesRep)).toEqual(["Sarah Lee", "John Smith"]);
	});

	it("sums same-day sales and zero-fills a 30 day window", () => {
		expect(snapshot.dailyRevenue).toHaveLength(30);
		expect(snapshot.dailyRevenue.at(-1)).toEqual({
			date: "2026-12-20",
			revenueUsdMinor: 3000,
		});
		expect(snapshot.dailyRevenue.at(-3)?.revenueUsdMinor).toBe(0);
	});
});
