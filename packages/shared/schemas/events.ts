import { z } from "zod";
import { TransactionSchema } from "./transaction";
import { AnalyticsSnapshotSchema } from "./analytics";
import { ChatMessage } from "./agent";

export const TransactionCreatedEvent = z.object({
  type: z.literal("transaction.created"),
  transaction: TransactionSchema,
});
export type TransactionCreatedEvent = z.infer<typeof TransactionCreatedEvent>;

export const AnalyticsUpdatedEvent = z.object({
  type: z.literal("analytics.updated"),
  snapshot: AnalyticsSnapshotSchema,
});
export type AnalyticsUpdatedEvent = z.infer<typeof AnalyticsUpdatedEvent>;

export const AgentInsightEvent = z.object({
  type: z.literal("agent.insight"),
  message: ChatMessage,
});
export type AgentInsightEvent = z.infer<typeof AgentInsightEvent>;

export const AppEvent = z.discriminatedUnion("type", [
  TransactionCreatedEvent, AnalyticsUpdatedEvent, AgentInsightEvent,
]);
export type AppEvent = z.infer<typeof AppEvent>;
