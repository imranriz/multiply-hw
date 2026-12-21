import type { ChatMessage, ClarificationOption } from "@multiply/shared";
import { ClarificationButtons } from "./ClarificationButtons";
import { InsightCard } from "./InsightCard";
import { InterpretationChip } from "./InterpretationChip";

export function ChatMessageItem({ message, onChoose }: {
  message: ChatMessage; onChoose: (option: ClarificationOption) => void;
}) {
  if (message.role === "insight") return <InsightCard message={message} />;
  const isUser = message.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[85%] rounded-xl px-3 py-2 text-sm
        ${isUser ? "bg-ink text-white" : "border border-line bg-surface text-ink"}`}>
        {message.interpretation && <InterpretationChip interpretation={message.interpretation} />}
        <p>{message.text}</p>
        {message.options.length > 0 && (
          <ClarificationButtons options={message.options} onChoose={onChoose} />
        )}
      </div>
    </div>
  );
}
