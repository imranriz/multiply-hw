// Using LLM to generated first seeded data, as the pdf task says it
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";

export interface LlmClient {
  generateStructured<T>(schema: z.ZodType<T>, system: string, prompt: string): Promise<T>;
  generateText(system: string, prompt: string): Promise<string>;
}

const MODEL = process.env.LLM_MODEL ?? "claude-haiku-5-5";

export function createLlmClient(): LlmClient {
  const anthropic = new Anthropic(); // reads ANTHROPIC_API_KEY
  const base = { model: MODEL, max_tokens: 16000 } as const;

  return {
    async generateStructured(schema, system, prompt) {
      const response = await anthropic.messages.parse({
        ...base, system,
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
        ...base, system,
        messages: [{ role: "user", content: prompt }],
        output_config: { effort: "low" },
      });
      const text = response.content
        .filter((block) => block.type === "text")
        .map((block) => block.text).join("");
      if (!text) throw new Error(`LLM returned no text (stop: ${response.stop_reason})`);
      return text;
    },
  };
}
