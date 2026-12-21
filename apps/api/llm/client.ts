/**
 * LLM client: one thin wrapper around the provider, used in exactly three places
 * (agent/parse.ts, monitor/drift.ts writeInsight, db/seed.ts).
 * LlmClient is an interface so tests and evals can pass a fake, and the provider
 * can change without touching callers. Set LLM_MODEL to switch models.
 */
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";

export interface LlmClient {
	generateStructured<T>(schema: z.ZodType<T>, system: string, prompt: string): Promise<T>;
	generateText(system: string, prompt: string): Promise<string>;
}

// Haiku for dev and testing (fast, cheap). Set LLM_MODEL=claude-opus-5-5 for the demo.
const MODEL = process.env.LLM_MODEL ?? "claude-haiku-5-5";

export function createLlmClient(): LlmClient {
	const anthropic = new Anthropic(); // reads ANTHROPIC_API_KEY
	const base = { model: MODEL, max_tokens: 16000 } as const;

	return {
		async generateStructured(schema, system, prompt) {
			const response = await anthropic.messages.parse({
				...base,
				system,
				messages: [{ role: "user", content: prompt }],
				output_config: { effort: "low", format: zodOutputFormat(schema) },
			});
			if (response.parsed_output == null) {
				throw new Error(`LLM returned no valid output (stop: ${response.stop_reason})`);
			}
			return response.parsed_output;
		},

		async generateText(system, prompt) {
			const response = await anthropic.messages.create({
				...base,
				system,
				messages: [{ role: "user", content: prompt }],
				output_config: { effort: "low" },
			});
			const text = response.content
				.filter((block) => block.type === "text")
				.map((block) => block.text)
				.join("");
			if (!text) throw new Error(`LLM returned no text (stop: ${response.stop_reason})`);
			return text;
		},
	};
}
