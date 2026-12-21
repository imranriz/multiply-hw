import { analyticsRouter } from "./analytics";
import { eventsRouter } from "./events";
import { transactionsRouter } from "./transactions";
import { router } from "./trpc";
import { chatRouter } from "./chat";

export const appRouter = router({
  transactions: transactionsRouter,
  analytics: analyticsRouter,
  events: eventsRouter,
  chat: chatRouter,
});
export type AppRouter = typeof appRouter;
