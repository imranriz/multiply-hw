/**
 * Agent contracts shared by API and web.
 * The LLM fills QueryIntent with raw mentions (the user's words); code turns
 * them into ResolvedFilters with a score; the policy wraps them in an
 * Interpretation with an action (run, flag, ask).
 */
import { z } from "zod";

export const FilterField = z.enum(["salesRep", "region", "customerName", "currency"]);
export type FilterField = z.infer<typeof FilterField>;

export const Mention = z.object({
	field: FilterField, // LLM's guess, resolve.ts may correct it
	text: z.string(), // exactly as the user wrote it: "john", "west"
});
export type Mention = z.infer<typeof Mention>;

export const QueryIntentSchema = z.object({
	mentions: z.array(Mention),
	dateFrom: z.iso.date().nullable(),
	dateTo: z.iso.date().nullable(),
	minAmountUsd: z.number().nullable(),
	maxAmountUsd: z.number().nullable(),
	sort: z.enum(["date_desc", "amount_desc", "amount_asc"]).nullable(),
});
export type QueryIntent = z.infer<typeof QueryIntentSchema>;

export const MatchType = z.enum(["exact", "learned", "fuzzy", "none"]);

export const Candidate = z.object({
	field: FilterField,
	value: z.string(),
	score: z.number(),
});
export type Candidate = z.infer<typeof Candidate>;

export const ResolvedFilter = z.object({
	field: FilterField,
	mentionText: z.string(),
	value: z.string().nullable(), // null when nothing matched
	matchType: MatchType,
	score: z.number().min(0).max(1),
	candidates: z.array(Candidate), // best first, used for "ask"
	ruleId: z.number().int().nullable(),
});
export type ResolvedFilter = z.infer<typeof ResolvedFilter>;

export const AgentAction = z.enum(["run", "flag", "ask"]);
export type AgentAction = z.infer<typeof AgentAction>;

export const Interpretation = z.object({
	filters: z.array(ResolvedFilter),
	action: AgentAction,
	summary: z.string(), // "Reading as: Region = West"
	confidence: z.number().min(0).max(1), // weakest filter's score
});
export type Interpretation = z.infer<typeof Interpretation>;

export const ClarificationOption = z.object({
	label: z.string(),
	field: FilterField,
	mentionText: z.string(),
	value: z.string(),
});
export type ClarificationOption = z.infer<typeof ClarificationOption>;

export const ChatMessage = z.object({
	id: z.string(),
	role: z.enum(["user", "agent", "insight"]),
	text: z.string(),
	createdAt: z.iso.datetime(),
	interpretation: Interpretation.nullable(),
	options: z.array(ClarificationOption),
});
export type ChatMessage = z.infer<typeof ChatMessage>;
