import type { ChatMessage } from "@multiply/shared";
import { formatDate } from "@/lib/format";

export function InsightCard({ message }: { message: ChatMessage }) {
  return (
    <div className="rounded-xl border border-accent-strong/30 bg-accent/60 px-3 py-2 text-sm">
      <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-accent-strong">
        ✱ Insight · {formatDate(message.createdAt)}
      </div>
      <p className="text-ink">{message.text}</p>
    </div>
  );
}
