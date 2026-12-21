import { z } from "zod";
import { ClarificationOption } from "@multiply/shared";
import { handleChatMessage, handleChoice } from "../agent/chat";
import { publicProcedure, router } from "./trpc";
import { deleteRule, listLearnedRules, ruleTrust } from "../agent/memory";

const sessionId = z.string().min(1);

export const chatRouter = router({
  send: publicProcedure
    .input(z.object({ text: z.string().trim().min(1).max(500), sessionId }))
    .mutation(({ input }) => handleChatMessage(input.text, input.sessionId)),
  choose: publicProcedure
    .input(z.object({ option: ClarificationOption, sessionId }))
    .mutation(({ input }) => handleChoice(input.sessionId, input.option)),
  learnedRules: publicProcedure.query(() =>
    listLearnedRules().map((rule) => ({ ...rule, trust: ruleTrust(rule) }))),
  deleteRule: publicProcedure.input(z.number().int())
    .mutation(({ input }) => deleteRule(input)),
});
