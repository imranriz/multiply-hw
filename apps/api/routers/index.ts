import { analyticsRouter } from "./analytics";
import { eventsRouter } from "./events";
import { transactionsRouter } from "./transactions";
import { router } from "./trpc";

export const appRouter = router({
  transactions: transactionsRouter,
  analytics: analyticsRouter,
  events: eventsRouter,
});
export type AppRouter = typeof appRouter;
