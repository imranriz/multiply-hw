import type { ChatMessage, ClarificationOption } from "@multiply/shared";
import { ClarificationButtons } from "./ClarificationButtons";
import { InterpretationChip } from "./InterpretationChip";
import { InsightCard } from "./InsightCard";

export function ChatMessageItem({ message, onChoose }: {
  message: ChatMessage; onChoose: (option: ClarificationOption) => void;
}) {
    if (message.role === "insight") return <InsightCard message={message} />;
  const isUser = message.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[85%] rounded-lg px-3 py-2 text-sm
        ${isUser ? "bg-indigo-600 text-white" : "bg-gray-100"}`}>
        {message.interpretation && <InterpretationChip interpretation={message.interpretation} />}
        <p>{message.text}</p>
        {message.options.length > 0 && (
          <ClarificationButtons options={message.options} onChoose={onChoose} />
        )}
      </div>
    </div>
  );
}
