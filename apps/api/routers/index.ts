/**
 * API surface. Routers stay thin: validate input with zod, call a service,
 * return. All logic lives in services, agent/ and monitor/.
 * AppRouter is exported as a type only, giving the web app end-to-end types.
 */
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
