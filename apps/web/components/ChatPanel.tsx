"use client";
import type { ChatMessage, ClarificationOption } from "@multiply/shared";
import { useEffect, useRef, useState } from "react";
import { ChatMessageItem } from "./ChatMessageItem";

export function ChatPanel({
	messages,
	pending,
	onSend,
	onChoose,
}: {
	messages: ChatMessage[];
	pending: boolean;
	onSend: (text: string) => void;
	onChoose: (option: ClarificationOption) => void;
}) {
	const [text, setText] = useState("");
	const list = useRef<HTMLDivElement>(null);
	// scroll only the message list, never the whole page
	// biome-ignore lint/correctness/useExhaustiveDependencies: messages and pending are scroll triggers
	useEffect(() => {
		list.current?.scrollTo({
			top: list.current.scrollHeight,
			behavior: "smooth",
		});
	}, [messages, pending]);

	function submit(event: React.FormEvent) {
		event.preventDefault();
		if (!text.trim() || pending) return;
		onSend(text.trim());
		setText("");
	}

	return (
		<div className="card flex h-[32rem] flex-col">
			<div ref={list} className="flex-1 space-y-3 overflow-y-auto p-4">
				{messages.length === 0 && (
					<p className="text-sm text-muted">
						Try &quot;show me John&apos;s deals&quot; or &quot;west coast deals this month&quot;.
					</p>
				)}
				{messages.map((m) => (
					<ChatMessageItem key={m.id} message={m} onChoose={onChoose} />
				))}
				{pending && <p className="text-sm text-muted">Thinking...</p>}
			</div>
			<form onSubmit={submit} className="flex gap-2 border-t border-line p-3">
				<input
					value={text}
					onChange={(e) => setText(e.target.value)}
					placeholder="Ask about transactions"
					className="flex-1 rounded-[10px] border border-line px-3 py-2 text-sm outline-none focus:border-ink"
				/>
				<button type="submit" className="btn-primary" disabled={pending}>
					Send
				</button>
			</form>
		</div>
	);
}
