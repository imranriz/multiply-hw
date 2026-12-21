/**
 * Confidence policy: decides when the agent runs silently, runs and checks,
 * or stops and asks. Pure functions over resolved filters, so the policy is
 * unit tested (confidence.test.ts) and tuned only through config.ts.
 *
 *   run  (>= 0.9)  show results, chip only
 *   flag (>= 0.7)  show results, then "Is that right?"
 *   ask  (< 0.7)   show options, run nothing
 *
 * Two near-equal candidates always ask, however high each one scores.
 */
import type { AgentAction, ResolvedFilter } from "@multiply/shared";
import { CONFIDENCE_THRESHOLDS as T } from "../config";

const FIELD_LABELS = {
	salesRep: "Sales Rep",
	region: "Region",
	customerName: "Customer",
	currency: "Currency",
} as const;

function isAmbiguous(filter: ResolvedFilter): boolean {
	const [top, second] = filter.candidates;
	return !!top && !!second && top.score - second.score < T.ambiguityMargin;
}

export function scoreFilter(filter: ResolvedFilter): number {
	if (!filter.value) return 0;
	if (isAmbiguous(filter)) return T.ambiguousScore;
	return filter.score;
}

// The weakest filter decides: one shaky filter makes the whole query shaky.
export function decideAction(filters: ResolvedFilter[]): AgentAction {
	if (filters.length === 0) return "run"; // e.g. "show all deals"
	const weakest = Math.min(...filters.map(scoreFilter));
	if (weakest >= T.run) return "run";
	if (weakest >= T.flag) return "flag";
	return "ask";
}

export function explainConfidence(filters: ResolvedFilter[]): string {
	if (filters.length === 0) return "Reading as: all transactions";
	const parts = filters.map((f) => {
		const label = FIELD_LABELS[f.field];
		if (!f.value) return `${label}: no match for "${f.mentionText}"`;
		if (isAmbiguous(f)) {
			return `"${f.mentionText}" could be ${f.candidates.map((c) => c.value).join(" or ")}`;
		}
		const note = f.matchType === "exact" ? "" : ` (from "${f.mentionText}")`;
		return `${label} = ${f.value}${note}`;
	});
	return `Reading as: ${parts.join(", ")}`;
}
