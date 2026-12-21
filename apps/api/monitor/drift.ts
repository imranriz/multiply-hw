/**
 * Drift monitor. Metric: average deal size by region (USD).
 *
 * Why this metric: deal size is what sales leaders watch, it moves on a single
 * transaction, and splitting by region gives a fair baseline for each team.
 *
 * Noteworthy only if ALL rules pass (thresholds in config.ts DRIFT_RULES):
 *   - enough history     at least minPriorDeals earlier deals in the region
 *   - big average move   window average shifts by at least minAverageChange
 *   - clear outlier      robust z-score (median and MAD) at least minRobustZ
 *   - not repetitive     no alert for that region within the cooldown
 * Median and MAD are used instead of mean and std dev so one old giant deal
 * cannot distort what "normal" looks like.
 *
 * Code decides; the LLM only rewrites the sentence. If the LLM fails, a code
 * template is used, so an alert is never lost.
 */
import { randomUUID } from "node:crypto";
import type { AgentInsightEvent, Transaction } from "@multiply/shared";
import { and, desc, eq, ne } from "drizzle-orm";
import { DRIFT_RULES as R } from "../config";
import { db } from "../db/client";
import { transactionsTable as t } from "../db/schema";
import { eventBus } from "../events/bus";
import { createLlmClient, type LlmClient } from "../llm/client";
import { fromMinorUnits } from "../money";

export type Severity = "medium" | "high";
export type DriftResult = {
	region: string;
	transactionId: number;
	amountMinor: number;
	beforeAverageMinor: number;
	afterAverageMinor: number;
	change: number; // 0.18 = average rose 18%
	zScore: number;
	priorCount: number;
	severity: Severity;
};

export type Stats = {
	count: number;
	mean: number;
	median: number;
	mad: number;
};

const lastAlertAt = new Map<string, number>(); // region -> ms timestamp

export function isNoteworthy(before: Stats, after: Stats, z: number): boolean {
	if (before.count < R.minPriorDeals || before.mean === 0) return false;
	const change = (after.mean - before.mean) / before.mean;
	return Math.abs(change) >= R.minAverageChange && Math.abs(z) >= R.minRobustZ;
}

export function severityOf(change: number, z: number): Severity {
	const veryLarge = Math.abs(change) >= 2 * R.minAverageChange || Math.abs(z) >= 2 * R.minRobustZ;
	return veryLarge ? "high" : "medium";
}

export function checkDrift(transaction: Transaction, now = Date.now()): DriftResult | null {
	const prior = regionAmounts(transaction.region, transaction.id);
	const before = summarize(prior);
	const after = summarize([transaction.amountMinor, ...prior.slice(0, R.windowSize - 1)]);
	const z = robustZScore(transaction.amountMinor, before);
	const change = before.mean ? (after.mean - before.mean) / before.mean : 0;
	console.log(
		`drift ${transaction.region}: prior ${before.count}, ` +
			`avg ${usd(before.mean)} -> ${usd(after.mean)} (${Math.round(change * 100)}%), z ${z.toFixed(1)}`,
	);

	if (!isNoteworthy(before, after, z)) return null;
	const last = lastAlertAt.get(transaction.region) ?? 0;
	if (now - last < R.cooldownMinutes * 60_000) return null;
	lastAlertAt.set(transaction.region, now);

	return {
		region: transaction.region,
		transactionId: transaction.id,
		amountMinor: transaction.amountMinor,
		beforeAverageMinor: Math.round(before.mean),
		afterAverageMinor: Math.round(after.mean),
		change,
		zScore: z,
		priorCount: before.count,
		severity: severityOf(change, z),
	};
}

function median(values: number[]): number {
	const sorted = [...values].sort((a, b) => a - b);
	const mid = Math.floor(sorted.length / 2);
	return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

export function summarize(values: number[]): Stats {
	if (values.length === 0) return { count: 0, mean: 0, median: 0, mad: 0 };
	const mid = median(values);
	return {
		count: values.length,
		mean: values.reduce((sum, v) => sum + v, 0) / values.length,
		median: mid,
		mad: median(values.map((v) => Math.abs(v - mid))), // median absolute deviation
	};
}

// Last `windowSize` deal amounts in a region, newest first.
export function regionAmounts(region: string, excludeId?: number): number[] {
	const conditions = [eq(t.region, region)];
	if (excludeId != null) conditions.push(ne(t.id, excludeId));
	return db
		.select({ amount: t.amountMinor })
		.from(t)
		.where(and(...conditions))
		.orderBy(desc(t.createdAt))
		.limit(R.windowSize)
		.all()
		.map((row) => row.amount);
}

export function regionStats(region: string, excludeId?: number): Stats {
	return summarize(regionAmounts(region, excludeId));
}

// How many robust std devs the value sits from the median.
export function robustZScore(value: number, stats: Stats): number {
	if (stats.mad === 0) return value === stats.median ? 0 : Infinity;
	return (value - stats.median) / (R.madScale * stats.mad);
}

const usd = (minor: number) => `$${Math.round(fromMinorUnits(minor)).toLocaleString("en-US")}`;

function facts(r: DriftResult): string {
	const direction = r.change > 0 ? "rose" : "fell";
	return (
		`${r.region} average deal size ${direction} ${Math.round(Math.abs(r.change) * 100)}% ` +
		`(${usd(r.beforeAverageMinor)} to ${usd(r.afterAverageMinor)}, last ${r.priorCount} deals) ` +
		`after a ${usd(r.amountMinor)} deal.`
	);
}

export async function writeInsight(
	result: DriftResult,
	llm: LlmClient = createLlmClient(),
): Promise<string> {
	try {
		return await llm.generateText(
			"Rewrite this sales alert as one short, plain sentence for a sales manager. " +
				"Keep every number exactly as given. Add no new facts.",
			facts(result),
		);
	} catch (error) {
		console.error("insight phrasing failed, using template", error);
		return facts(result);
	}
}

// last few insights, replayed on every stream connect so a reconnect
// (or page reload) does not lose an insight published in the gap
const recent: AgentInsightEvent[] = [];
const RECENT_INSIGHTS_KEPT = 5;

export function recentInsights(): AgentInsightEvent[] {
	return [...recent];
}

export function startDriftMonitor(): () => void {
	return eventBus.subscribe((event) => {
		if (event.type !== "transaction.created") return;
		const result = checkDrift(event.transaction);
		if (!result) return;
		void writeInsight(result).then((text) => {
			const insight: AgentInsightEvent = {
				type: "agent.insight",
				message: {
					id: randomUUID(),
					role: "insight",
					text,
					createdAt: new Date().toISOString(),
					interpretation: null,
					options: [],
				},
			};
			recent.push(insight);
			if (recent.length > RECENT_INSIGHTS_KEPT) recent.shift();
			eventBus.publish(insight);
		});
	});
}
