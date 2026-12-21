"use client";
import { useState } from "react";
import type { ChatMessage, ClarificationOption, TransactionFilters } from "@multiply/shared";
import { trpc } from "@/lib/trpc";

type Reply = { message: ChatMessage; filter: TransactionFilters | null };

export function useChat(onFilter: (filter: TransactionFilters) => void) {
  const [sessionId] = useState(() => crypto.randomUUID());
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState(false);

  function add(message: ChatMessage) {
    setMessages((list) => [...list, message]);
  }

  async function run(userText: string, request: () => Promise<Reply>) {
    add({ id: crypto.randomUUID(), role: "user", text: userText,
      createdAt: new Date().toISOString(), interpretation: null, options: [] });
    setPending(true);
    try {
      const reply = await request();
      add(reply.message);
      if (reply.filter) onFilter(reply.filter);
    } finally {
      setPending(false);
    }
  }

  const send = (text: string) =>
    run(text, () => trpc.chat.send.mutate({ text, sessionId }));
  const choose = (option: ClarificationOption) =>
    run(option.label, () => trpc.chat.choose.mutate({ option, sessionId }));

  return { messages, pending, send, choose, add };
}