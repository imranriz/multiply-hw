/**
 * Resolver: turns the words the user typed ("john", "west coast") into values
 * that actually exist in the data ("John Smith", "West"). Code only, no LLM.
 *
 * Matching is tiered on purpose (exact, token, contains, prefix, typo) rather
 * than one fuzzy number: each tier maps to a confidence action and can be
 * explained to the user ("matched first name"). Scores live in config.ts.
 */
import {
	type Candidate,
	CurrencyCode,
	FilterField,
	type Mention,
	Region,
	type ResolvedFilter,
} from "@multiply/shared";
import { distance } from "fastest-levenshtein";
import { CONFIDENCE_THRESHOLDS, MATCH_SCORES } from "../config";
import { db } from "../db/client";
import { transactionsTable as t } from "../db/schema";

export type KnownValues = Record<FilterField, string[]>;

const MAX_CANDIDATES = 4; // options shown when we ask

const FILLER = new Set(["region", "deals", "deal", "sales", "rep", "customer", "the"]);

export function normalize(text: string): string {
	return text
		.toLowerCase()
		.replace(/'s\b/g, "")
		.replace(/[^a-z0-9 ]/g, " ")
		.split(/\s+/)
		.filter((w) => w && !FILLER.has(w))
		.join(" ");
}

export function similarityScore(mention: string, value: string): number {
	const a = normalize(mention);
	const b = normalize(value);
	if (!a || !b) return 0;
	if (a === b) return MATCH_SCORES.exact;

	const mentionWords = a.split(" ");
	const valueWords = b.split(" ");
	if (mentionWords.every((w) => valueWords.includes(w))) return MATCH_SCORES.token;
	if (valueWords.every((w) => mentionWords.includes(w))) return MATCH_SCORES.contains;
	if (a.length >= 3 && valueWords.some((w) => w.startsWith(a))) return MATCH_SCORES.prefix;

	const typo = 1 - distance(a, b) / Math.max(a.length, b.length);
	return Math.max(0, typo * MATCH_SCORES.fuzzyWeight);
}

export function loadKnownValues(): KnownValues {
	const reps = db.selectDistinct({ value: t.salesRep }).from(t).all();
	const customers = db.selectDistinct({ value: t.customerName }).from(t).all();
	return {
		salesRep: reps.map((row) => row.value),
		customerName: customers.map((row) => row.value),
		region: [...Region.options],
		currency: [...CurrencyCode.options],
	};
}

export function findCandidates(text: string, field: FilterField, known: KnownValues): Candidate[] {
	return known[field]
		.map((value) => ({ field, value, score: similarityScore(text, value) }))
		.filter((c) => c.score >= CONFIDENCE_THRESHOLDS.candidateMin)
		.sort((a, b) => b.score - a.score);
}

export function resolveMention(
	mention: Mention,
	known: KnownValues,
	lookupRule: RuleLookup = noRules,
): ResolvedFilter {
	// 1. learned rule wins, if it still points at a real value
	const rule = lookupRule(mention.text, mention.field);
	if (rule && known[mention.field].includes(rule.value)) {
		return {
			field: mention.field,
			mentionText: mention.text,
			value: rule.value,
			matchType: "learned",
			score: rule.trust,
			candidates: [{ field: mention.field, value: rule.value, score: rule.trust }],
			ruleId: rule.id,
		};
	}

	// 2. fuzzy match in the guessed field
	let candidates = findCandidates(mention.text, mention.field, known);

	// 3. weak there: the LLM may have guessed the field wrong, search all
	if ((candidates[0]?.score ?? 0) < CONFIDENCE_THRESHOLDS.run) {
		candidates = FilterField.options
			.flatMap((field) => findCandidates(mention.text, field, known))
			.sort((a, b) => b.score - a.score);
	}

	const best = candidates[0];
	return {
		field: best?.field ?? mention.field,
		mentionText: mention.text,
		value: best?.value ?? null,
		matchType: !best ? "none" : best.score === MATCH_SCORES.exact ? "exact" : "fuzzy",
		score: best?.score ?? 0,
		candidates: candidates.slice(0, MAX_CANDIDATES),
		ruleId: null,
	};
}

export type RuleLookup = (
	phrase: string,
	field: FilterField,
) => { id: number; value: string; trust: number } | null;
const noRules: RuleLookup = () => null;

export function resolveMentions(
	mentions: Mention[],
	known = loadKnownValues(),
	lookupRule: RuleLookup = noRules,
): ResolvedFilter[] {
	return mentions.map((mention) => resolveMention(mention, known, lookupRule));
}
