"use client";
import { useState } from "react";
import type { AnalyticsSnapshot } from "@multiply/shared";
import { useLiveEvents } from "./useLiveEvents";

export function useAnalytics(): AnalyticsSnapshot | null {
  const [snapshot, setSnapshot] = useState<AnalyticsSnapshot | null>(null);
  useLiveEvents((event) => {
    if (event.type === "analytics.updated") setSnapshot(event.snapshot);
  });
  return snapshot;
}