/**
 * Learned memory: one table of rules ("john" means John Smith) with usage stats.
 *
 * - A rule may only point at a value that exists in the data (validateLesson).
 * - Trust starts at "flag" level, rises with each confirm, falls with each
 *   override. Enough overrides retire the rule, so bad lessons fade out.
 * - Plain SQL rows, no embeddings: easy to inspect, list and delete in the UI.
 */
import type { FilterField } from "@multiply/shared";
import { and, desc, eq, isNull } from "drizzle-orm";
import { CONFIDENCE_THRESHOLDS as T } from "../config";
import { db } from "../db/client";
import { learnedRulesTable as rules } from "../db/schema";
import { type KnownValues, loadKnownValues, normalize } from "./resolve";

export type LearnedRule = typeof rules.$inferSelect;

export type Outcome = "applied" | "confirmed" | "overridden";

export type Lesson = {
	kind: "alias" | "term";
	field: FilterField | null; // null for term rules
	phrase: string; // what the user typed: "john"
	value: string; // what they meant: "John Smith"
};

export function validateLesson(
	lesson: Lesson,
	known: KnownValues = loadKnownValues(),
): { ok: true } | { ok: false; reason: string } {
	if (!normalize(lesson.phrase)) return { ok: false, reason: "empty phrase" };
	if (lesson.kind === "term")
		return lesson.value.trim() ? { ok: true } : { ok: false, reason: "empty term" };
	if (!lesson.field || !known[lesson.field].includes(lesson.value)) {
		return {
			ok: false,
			reason: `"${lesson.value}" is not a known ${lesson.field}`,
		};
	}
	if (normalize(lesson.phrase) === normalize(lesson.value)) {
		return { ok: false, reason: "phrase already matches exactly" };
	}
	return { ok: true };
}

export function findRule(phrase: string, field: FilterField): LearnedRule | null {
	return (
		db
			.select()
			.from(rules)
			.where(
				and(
					eq(rules.kind, "alias"),
					eq(rules.field, field),
					eq(rules.phrase, normalize(phrase)),
					eq(rules.retired, false),
				),
			)
			.get() ?? null
	);
}

export function ruleTrust(rule: LearnedRule): number {
	const trust =
		T.learnedBase +
		rule.timesConfirmed * T.trustPerConfirm -
		rule.timesOverridden * T.trustPerOverride;
	return Math.min(1, Math.max(0, trust));
}

export function saveLesson(
	lesson: Lesson,
): { ok: true; rule: LearnedRule } | { ok: false; reason: string } {
	const check = validateLesson(lesson);
	if (!check.ok) return check;

	const phrase = normalize(lesson.phrase);
	const fieldMatch = lesson.field ? eq(rules.field, lesson.field) : isNull(rules.field);
	const existing = db
		.select()
		.from(rules)
		.where(and(eq(rules.kind, lesson.kind), fieldMatch, eq(rules.phrase, phrase)))
		.get();

	if (existing && existing.value === lesson.value && !existing.retired) {
		recordOutcome(existing.id, "confirmed"); // same lesson again: more trust
		return { ok: true, rule: existing };
	}
	if (existing) {
		const rule = db
			.update(rules)
			.set({
				value: lesson.value,
				retired: false,
				timesApplied: 0,
				timesConfirmed: 0,
				timesOverridden: 0,
			})
			.where(eq(rules.id, existing.id))
			.returning()
			.get();
		return { ok: true, rule };
	}
	const rule = db
		.insert(rules)
		.values({
			kind: lesson.kind,
			field: lesson.field,
			phrase,
			value: lesson.value,
			createdAt: new Date().toISOString(),
		})
		.returning()
		.get();
	return { ok: true, rule };
}

export function recordOutcome(ruleId: number, outcome: Outcome): void {
	const rule = db.select().from(rules).where(eq(rules.id, ruleId)).get();
	if (!rule) return;
	const update =
		outcome === "applied"
			? { timesApplied: rule.timesApplied + 1 }
			: outcome === "confirmed"
				? { timesConfirmed: rule.timesConfirmed + 1 }
				: {
						timesOverridden: rule.timesOverridden + 1,
						retired: rule.timesOverridden + 1 >= T.retireAfterOverrides,
					};
	db.update(rules).set(update).where(eq(rules.id, ruleId)).run();
}

export function listLearnedRules(): LearnedRule[] {
	return db.select().from(rules).orderBy(desc(rules.createdAt)).all();
}

export function deleteRule(id: number): void {
	db.delete(rules).where(eq(rules.id, id)).run();
}

export type RuleMatch = { id: number; value: string; trust: number };

export function lookupRule(phrase: string, field: FilterField): RuleMatch | null {
	const rule = findRule(phrase, field);
	return rule ? { id: rule.id, value: rule.value, trust: ruleTrust(rule) } : null;
}
