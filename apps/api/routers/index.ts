import { analyticsRouter } from "./analytics";
import { chatRouter } from "./chat";
import { eventsRouter } from "./events";
import { transactionsRouter } from "./transactions";
import { router } from "./trpc";

export const appRouter = router({
	transactions: transactionsRouter,
	analytics: analyticsRouter,
	events: eventsRouter,
	chat: chatRouter,
});
export type AppRouter = typeof appRouter;
