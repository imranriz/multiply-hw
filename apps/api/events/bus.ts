import type { AppEvent } from "@multiply/shared";

type Handler = (event: AppEvent) => void;

export interface EventBus {
  publish(event: AppEvent): void;
  subscribe(handler: Handler): () => void; // returns unsubscribe
}

export function createInMemoryEventBus(): EventBus {
  const handlers = new Set<Handler>();
  return {
    publish(event) {
      for (const handler of handlers) {
        try { handler(event); }
        catch (error) { console.error("event handler failed", event.type, error); }
      }
    },
    subscribe(handler) {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
  };
}

// single process, single bus: see README for the multi-server path
export const eventBus = createInMemoryEventBus();
