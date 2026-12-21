"use client";
import type { AnalyticsUpdatedEvent, AppEvent } from "@multiply/shared";
import { useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";

type Listener = (event: AppEvent) => void;
const listeners = new Set<Listener>();
let connection: { unsubscribe(): void } | null = null;
let latestSnapshot: AnalyticsUpdatedEvent | null = null;

function connect() {
	if (connection) return;
	connection = trpc.events.stream.subscribe(undefined, {
		onData(event) {
			if (event.type === "analytics.updated") latestSnapshot = event;
			for (const listener of listeners) listener(event);
		},
		onError(error) {
			console.error("live events", error);
		},
	});
}

export function useLiveEvents(onEvent: Listener) {
	const handler = useRef(onEvent);
	useEffect(() => {
		handler.current = onEvent;
	});

	useEffect(() => {
		const listener: Listener = (event) => handler.current(event);
		listeners.add(listener);
		connect();
		if (latestSnapshot) listener(latestSnapshot);
		return () => {
			listeners.delete(listener);
			if (listeners.size === 0) {
				connection?.unsubscribe();
				connection = null;
			}
		};
	}, []);
}
