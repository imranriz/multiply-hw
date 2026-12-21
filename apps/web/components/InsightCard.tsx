import type { ChatMessage } from "@multiply/shared";
import { formatDate } from "@/lib/format";

export function InsightCard({ message }: { message: ChatMessage }) {
  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm">
      <div className="mb-1 text-xs font-semibold text-amber-700">
        Insight · {formatDate(message.createdAt)}
      </div>
      <p className="text-amber-900">{message.text}</p>
    </div>
  );
}