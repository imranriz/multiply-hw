/**
 * Every tunable number in the app lives here, each with the reason for its value.
 * Changing agent or drift behaviour means editing this file, not hunting through logic.
 */

// When the agent runs silently, runs and checks, or stops and asks (agent/confidence.ts).
export const CONFIDENCE_THRESHOLDS = {
	run: 0.9, // at or above: run silently, show the interpretation chip
	flag: 0.7, // at or above: run, then ask "Is that right?"
	candidateMin: 0.6, // scores below this are not shown as options
	ambiguityMargin: 0.1, // top two candidates this close: always ask
	ambiguousScore: 0.5, // near-tied candidates: forced below flag, so we ask
	learnedBase: 0.85, // starting trust of a learned rule (flag level)
	retireAfterOverrides: 3, // overrides needed before a rule is retired
	trustPerConfirm: 0.05, // one confirm: 0.85 -> 0.90, rule runs silently
	trustPerOverride: 0.15, // one override drops it to ask range fast
} as const;

// When a new deal is noteworthy enough to post an insight (monitor/drift.ts).
// Tuned so a demo deal can trigger it; production would be stricter (see README).
export const DRIFT_RULES = {
	windowSize: 10, // average over the region's last 10 deals, so one deal can move it
	minPriorDeals: 10, // fewer deals: the average is too noisy to judge
	minAverageChange: 0.1, // window average must move at least 10%
	minRobustZ: 2.5, // new deal must be a clear outlier (median/MAD based)
	madScale: 1.4826, // makes MAD comparable to a standard deviation
	cooldownMinutes: 2, // at most one alert per region every 2 minutes
} as const;

// How strongly a typed word matches a known value (agent/resolve.ts).
// Each tier lines up with a confidence action above.
export const MATCH_SCORES = {
	exact: 1, // "john smith" = "John Smith": run
	token: 0.9, // "maria" is a whole word of "Maria Lopez": run if unique
	contains: 0.85, // "west coast" contains "West": flag
	prefix: 0.75, // "westf" starts "Westfield Corp": flag
	fuzzyWeight: 0.8, // typo similarity is scaled down, never reaches run
} as const;
