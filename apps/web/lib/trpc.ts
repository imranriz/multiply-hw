// Typed API client. Subscriptions go over SSE, everything else over batched HTTP.
import type { AppRouter } from "@multiply/api/router";
import { createTRPCClient, httpBatchLink, httpSubscriptionLink, splitLink } from "@trpc/client";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/trpc";

export const trpc = createTRPCClient<AppRouter>({
	links: [
		splitLink({
			condition: (op) => op.type === "subscription",
			true: httpSubscriptionLink({ url: API_URL }), // SSE
			false: httpBatchLink({ url: API_URL }),
		}),
	],
});
