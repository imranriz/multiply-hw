/**
 * Parse: the agent's only LLM step. Classifies the message and copies the
 * user's words into typed mentions, validated by a zod schema (structured
 * output). It never chooses database values; resolve.ts does that in code.
 */
import { FilterField, QueryIntentSchema } from "@multiply/shared";
import { z } from "zod";
import { createLlmClient, type LlmClient } from "../llm/client";
import type { LearnedRule } from "./memory";

const ParsedMessageSchema = z.object({
	kind: z.enum(["query", "correction", "confirmation"]),
	intent: QueryIntentSchema.nullable(),
	correction: z
		.object({
			field: FilterField,
			mentionText: z.string(), // the word from before: "john"
			intendedText: z.string(), // what they meant: "John Smith"
			rejectedText: z.string().nullable(), // what they did not mean: "John Doe"
		})
		.nullable(),
	confirmed: z.boolean().nullable(),
});
export type ParsedMessage = z.infer<typeof ParsedMessageSchema>;

export type TermRule = Pick<LearnedRule, "phrase" | "value">;

export function buildParsePrompt(termRules: TermRule[]): string {
	const terms = termRules.map((r) => `- "${r.phrase}" means: ${r.value}`).join("\n");
	return `You turn a sales dashboard chat message into JSON.
Never invent database values. Copy the user's words into mentions as written.
Fields: salesRep (a person), region (West, East, Central, South, or a direction),
customerName (a company), currency.
kind:
- query: a request for transactions. Fill intent, one mention per filter word.
- correction: the user says the previous reading was wrong
  ("no, I meant John Smith"). Fill correction.
- confirmation: a yes or no to "Is that right?". Fill confirmed.
Convert relative dates ("last week") to YYYY-MM-DD using today's date.
Amounts are USD.${terms ? `\nLearned terms:\n${terms}` : ""}`;
}

export type ParseContext = {
	previousSummary: string | null; // "Reading as: Sales Rep = John Doe"
	termRules: TermRule[];
	today?: string; // YYYY-MM-DD, defaults to now
};

let defaultLlm: LlmClient | null = null;
function getLlm(): LlmClient {
	defaultLlm ??= createLlmClient();
	return defaultLlm;
}

export async function parseMessage(
	text: string,
	context: ParseContext,
	llm: LlmClient = getLlm(),
): Promise<ParsedMessage> {
	const today = context.today ?? new Date().toISOString().slice(0, 10);
	const userContent = [
		`Today: ${today}`,
		`Previous reading: ${context.previousSummary ?? "none"}`,
		`Message: ${text}`,
	].join("\n");
	return llm.generateStructured(
		ParsedMessageSchema,
		buildParsePrompt(context.termRules),
		userContent,
	);
}
