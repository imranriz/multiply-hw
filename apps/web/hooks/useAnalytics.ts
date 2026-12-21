"use client";
// Latest server-computed snapshot. The browser never recomputes analytics.
import type { AnalyticsSnapshot } from "@multiply/shared";
import { useState } from "react";
import { useLiveEvents } from "./useLiveEvents";

export function useAnalytics(): AnalyticsSnapshot | null {
	const [snapshot, setSnapshot] = useState<AnalyticsSnapshot | null>(null);
	useLiveEvents((event) => {
		if (event.type === "analytics.updated") setSnapshot(event.snapshot);
	});
	return snapshot;
}
