/**
 * Live stream (tRPC subscription over SSE): one connection per browser tab.
 * Sends the current snapshot on connect, then every bus event in order.
 * SSE fits because data only flows server to client, and browsers reconnect
 * automatically.
 */
import type { AppEvent } from "@multiply/shared";
import { currentSnapshot } from "../analytics/service";
import { eventBus } from "../events/bus";
import { recentInsights } from "../monitor/drift";
import { publicProcedure, router } from "./trpc";

export const eventsRouter = router({
	stream: publicProcedure.subscription(async function* ({ signal }) {
		const queue: AppEvent[] = [];
		let wake: (() => void) | null = null;

		const unsubscribe = eventBus.subscribe((event) => {
			queue.push(event);
			wake?.();
		});
		const onAbort = () => wake?.();
		signal?.addEventListener("abort", onAbort);

		try {
			yield {
				type: "analytics.updated",
				snapshot: currentSnapshot(),
			} satisfies AppEvent;
			// replay recent insights; the client skips ids it already shows
			for (const insight of recentInsights()) yield insight;

			while (!signal?.aborted) {
				if (queue.length === 0) {
					await new Promise<void>((resolve) => {
						wake = resolve;
					});
					wake = null;
				}
				while (queue.length > 0) yield queue.shift()!;
			}
		} finally {
			unsubscribe();
			signal?.removeEventListener("abort", onAbort);
		}
	}),
});
