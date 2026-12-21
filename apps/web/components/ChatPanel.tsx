"use client";
import { useEffect, useRef, useState } from "react";
import type { ChatMessage, ClarificationOption } from "@multiply/shared";
import { ChatMessageItem } from "./ChatMessageItem";

export function ChatPanel({ messages, pending, onSend, onChoose }: {
  messages: ChatMessage[]; pending: boolean;
  onSend: (text: string) => void; onChoose: (option: ClarificationOption) => void;
}) {
  const [text, setText] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!text.trim() || pending) return;
    onSend(text.trim());
    setText("");
  }

  return (
    <div className="flex h-[32rem] flex-col rounded-lg border bg-white">
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {messages.length === 0 && (
          <p className="text-sm text-gray-400">Try: "show me John's deals" or "west coast this month"</p>
        )}
        {messages.map((m) => <ChatMessageItem key={m.id} message={m} onChoose={onChoose} />)}
        {pending && <p className="text-sm text-gray-400">Thinking...</p>}
        <div ref={bottom} />
      </div>
      <form onSubmit={submit} className="border-t p-2">
        <input value={text} onChange={(e) => setText(e.target.value)}
          placeholder="Ask about transactions" className="w-full rounded-md border px-3 py-2 text-sm" />
      </form>
    </div>
  );
}