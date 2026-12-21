/**
 * Chat orchestrator: the only file that knows the order of the agent's steps.
 *
 * Every message goes through a fixed pipeline, not an autonomous loop:
 *   1. parse      (LLM)  text -> query | correction | confirmation
 *   2. resolve    (code) mentions -> real values from the data or learned rules
 *   3. confidence (code) weakest filter decides: run | flag | ask
 *   4. execute    (code) filters -> rows (skipped on "ask")
 *   5. learn      (code) choices and corrections become rules in memory.ts
 *
 * Keeping the LLM to step 1 makes every decision testable and explainable.
 */
import { randomUUID } from "node:crypto";
import type {
	ChatMessage,
	ClarificationOption,
	Interpretation,
	QueryIntent,
	ResolvedFilter,
	TransactionFilters,
} from "@multiply/shared";
import { CONFIDENCE_THRESHOLDS } from "../config";
import { decideAction, explainConfidence, scoreFilter } from "./confidence";
import { executeIntent } from "./execute";
import { listLearnedRules, lookupRule, recordOutcome, saveLesson } from "./memory";
import { type ParsedMessage, parseMessage } from "./parse";
import { resolveMentions } from "./resolve";

export type ChatReply = {
	message: ChatMessage;
	filter: TransactionFilters | null;
};

type Session = {
	intent: QueryIntent;
	filters: ResolvedFilter[];
	summary: string;
};
const sessions = new Map<string, Session>(); // one entry per browser tab

function agentMessage(
	text: string,
	interpretation: Interpretation | null = null,
	options: ClarificationOption[] = [],
): ChatMessage {
	return {
		id: randomUUID(),
		role: "agent",
		text,
		createdAt: new Date().toISOString(),
		interpretation,
		options,
	};
}

function optionsFor(filters: ResolvedFilter[]): ClarificationOption[] {
	return filters
		.filter((f) => scoreFilter(f) < CONFIDENCE_THRESHOLDS.flag)
		.flatMap((f) =>
			f.candidates.map((c) => ({
				label: c.value,
				field: c.field,
				mentionText: f.mentionText,
				value: c.value,
			})),
		);
}

function respond(sessionId: string, intent: QueryIntent, filters: ResolvedFilter[]): ChatReply {
	const action = decideAction(filters);
	const summary = explainConfidence(filters);
	const confidence = filters.length === 0 ? 1 : Math.min(...filters.map(scoreFilter));
	const interpretation: Interpretation = {
		filters,
		action,
		summary,
		confidence,
	};
	sessions.set(sessionId, { intent, filters, summary });

	if (action === "ask") {
		const options = optionsFor(filters);
		const question = options.length > 0 ? "Which did you mean?" : "Can you rephrase that?";
		return {
			message: agentMessage(question, interpretation, options),
			filter: null,
		};
	}
	const { filter, transactions } = executeIntent(intent, filters);
	const check = action === "flag" ? " Is that right?" : "";
	return {
		message: agentMessage(`Found ${transactions.length} transactions.${check}`, interpretation),
		filter,
	};
}

export async function handleChatMessage(text: string, sessionId: string): Promise<ChatReply> {
	const session = sessions.get(sessionId);
	let parsed: ParsedMessage;
	try {
		parsed = await parseMessage(text, {
			previousSummary: session?.summary ?? null,
			termRules: listLearnedRules().filter((r) => r.kind === "term" && !r.retired),
		});
	} catch (error) {
		console.error("parse failed", error);
		return {
			message: agentMessage("Sorry, I could not read that. Try rephrasing."),
			filter: null,
		};
	}

	if (parsed.kind === "query" && parsed.intent) {
		return handleQuery(sessionId, parsed.intent);
	}
	if (!session) {
		return {
			message: agentMessage("Ask me for some transactions first."),
			filter: null,
		};
	}
	if (parsed.kind === "correction" && parsed.correction) {
		return handleCorrection(sessionId, session, parsed.correction);
	}
	if (parsed.kind === "confirmation" && parsed.confirmed != null) {
		return handleConfirmation(sessionId, session, parsed.confirmed);
	}
	return { message: agentMessage("Can you rephrase that?"), filter: null };
}

export function handleQuery(sessionId: string, intent: QueryIntent): ChatReply {
	const filters = resolveMentions(intent.mentions, undefined, lookupRule);
	for (const f of filters) if (f.ruleId) recordOutcome(f.ruleId, "applied");
	return respond(sessionId, intent, filters);
}

type Correction = NonNullable<ParsedMessage["correction"]>;

function overrideFilter(filters: ResolvedFilter[], option: ClarificationOption): ResolvedFilter[] {
	const chosen: ResolvedFilter = {
		field: option.field,
		mentionText: option.mentionText,
		value: option.value,
		matchType: "exact",
		score: 1,
		candidates: [],
		ruleId: null,
	};
	const sameMention = (f: ResolvedFilter) =>
		f.mentionText.toLowerCase() === option.mentionText.toLowerCase();
	const index = filters.findIndex(sameMention);
	const fallback = filters.findIndex((f) => f.field === option.field);
	const target = index >= 0 ? index : fallback;
	return target >= 0 ? filters.with(target, chosen) : [...filters, chosen];
}

export function handleChoice(sessionId: string, option: ClarificationOption): ChatReply {
	const session = sessions.get(sessionId);
	if (!session)
		return {
			message: agentMessage("Ask me for some transactions first."),
			filter: null,
		};
	const note = learnFrom(session, option);
	return withNote(
		note,
		respond(sessionId, session.intent, overrideFilter(session.filters, option)),
	);
}

export function handleCorrection(
	sessionId: string,
	session: Session,
	correction: Correction,
): ChatReply {
	const [match] = resolveMentions([{ field: correction.field, text: correction.intendedText }]);
	if (!match?.value) {
		return {
			message: agentMessage(`I could not find "${correction.intendedText}".`),
			filter: null,
		};
	}
	const option = {
		label: match.value,
		field: match.field,
		mentionText: correction.mentionText,
		value: match.value,
	};
	const note = learnFrom(session, option);
	return withNote(
		note,
		respond(sessionId, session.intent, overrideFilter(session.filters, option)),
	);
}

export function handleConfirmation(
	_sessionId: string,
	session: Session,
	confirmed: boolean,
): ChatReply {
	for (const f of session.filters) {
		if (f.ruleId) recordOutcome(f.ruleId, confirmed ? "confirmed" : "overridden");
	}
	if (confirmed) return { message: agentMessage("Great, keeping that."), filter: null };
	const options = session.filters.flatMap((f) =>
		f.candidates.map((c) => ({
			label: c.value,
			field: c.field,
			mentionText: f.mentionText,
			value: c.value,
		})),
	);
	const text = options.length > 0 ? "Which did you mean?" : "What did you mean instead?";

	return { message: agentMessage(text, null, options), filter: null };
}

function learnFrom(session: Session, option: ClarificationOption): string {
	const replaced = session.filters.find(
		(f) => f.mentionText.toLowerCase() === option.mentionText.toLowerCase(),
	);
	if (replaced?.ruleId && replaced.value !== option.value) {
		recordOutcome(replaced.ruleId, "overridden"); // the learned rule was wrong
	}
	const saved = saveLesson({
		kind: "alias",
		field: option.field,
		phrase: option.mentionText,
		value: option.value,
	});
	return saved.ok ? `Got it, "${option.mentionText}" means ${option.value}. ` : "";
}

function withNote(note: string, reply: ChatReply): ChatReply {
	return {
		...reply,
		message: { ...reply.message, text: note + reply.message.text },
	};
}
