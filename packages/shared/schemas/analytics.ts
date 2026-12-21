// The analytics snapshot pushed to every client. All amounts are USD cents.
import { z } from "zod";
import { Region } from "./transaction";

const usdMinor = z.number().int();

export const RegionRevenue = z.object({
	region: Region,
	revenueUsdMinor: usdMinor,
	dealCount: z.number().int(),
	averageDealUsdMinor: usdMinor,
});
export type RegionRevenue = z.infer<typeof RegionRevenue>;

export const RepRevenue = z.object({
	salesRep: z.string(),
	revenueUsdMinor: usdMinor,
	dealCount: z.number().int(),
});
export type RepRevenue = z.infer<typeof RepRevenue>;

export const DailyRevenue = z.object({
	date: z.iso.date(), // YYYY-MM-DD
	revenueUsdMinor: usdMinor,
});
export type DailyRevenue = z.infer<typeof DailyRevenue>;

export const AnalyticsSnapshotSchema = z.object({
	totalRevenueUsdMinor: usdMinor,
	transactionCount: z.number().int(),
	averageDealUsdMinor: usdMinor,
	revenueByRegion: z.array(RegionRevenue),
	topReps: z.array(RepRevenue),
	dailyRevenue: z.array(DailyRevenue),
	generatedAt: z.iso.datetime(),
});
export type AnalyticsSnapshot = z.infer<typeof AnalyticsSnapshotSchema>;
