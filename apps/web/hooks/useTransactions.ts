"use client";
import type { Transaction, TransactionFilters } from "@multiply/shared";
import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import { useLiveEvents } from "./useLiveEvents";

export function useTransactions(filter: TransactionFilters) {
	const [rows, setRows] = useState<Transaction[]>([]);
	const [version, setVersion] = useState(0); // bumps on every new transaction
	const filterKey = JSON.stringify(filter);

	useLiveEvents((event) => {
		if (event.type === "transaction.created") setVersion((v) => v + 1);
	});

	// biome-ignore lint/correctness/useExhaustiveDependencies: version is a refetch trigger
	useEffect(() => {
		let cancelled = false;
		trpc.transactions.list.query(JSON.parse(filterKey)).then((result) => {
			if (!cancelled) setRows(result);
		});
		return () => {
			cancelled = true;
		};
	}, [filterKey, version]);

	return rows;
}
