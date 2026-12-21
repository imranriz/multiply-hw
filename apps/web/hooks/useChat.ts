"use client";
/**
 * Chat state for one tab: messages, a pending flag, and a session id so the
 * server can link "no, I meant John Smith" to the previous question.
 * The agent's filter is handed to the page (onFilter), which drives the table.
 * Drift insights arrive over the live stream and join the same message list.
 */
import type { ChatMessage, ClarificationOption, TransactionFilters } from "@multiply/shared";
import { useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { useLiveEvents } from "./useLiveEvents";

type Reply = { message: ChatMessage; filter: TransactionFilters | null };

export function useChat(onFilter: (filter: TransactionFilters) => void) {
	const sessionRef = useRef<string | null>(null);
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const [pending, setPending] = useState(false);

	// created on first send (browser only), then reused for this tab
	function sessionId(): string {
		sessionRef.current ??= crypto.randomUUID();
		return sessionRef.current;
	}

	function add(message: ChatMessage) {
		setMessages((list) => [...list, message]);
	}

	useLiveEvents((event) => {
		if (event.type !== "agent.insight") return;
		// insights are replayed on every reconnect, so skip ones already shown
		setMessages((list) =>
			list.some((m) => m.id === event.message.id) ? list : [...list, event.message],
		);
	});

	async function run(userText: string, request: () => Promise<Reply>) {
		add({
			id: crypto.randomUUID(),
			role: "user",
			text: userText,
			createdAt: new Date().toISOString(),
			interpretation: null,
			options: [],
		});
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
		run(text, () => trpc.chat.send.mutate({ text, sessionId: sessionId() }));
	const choose = (option: ClarificationOption) =>
		run(option.label, () => trpc.chat.choose.mutate({ option, sessionId: sessionId() }));

	return { messages, pending, send, choose, add };
}
