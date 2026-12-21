"use client";
import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";

type Rule = Awaited<ReturnType<typeof trpc.chat.learnedRules.query>>[number];

export function LearnedRulesPanel({ refreshKey }: { refreshKey: number }) {
	const [rules, setRules] = useState<Rule[]>([]);
	const load = () => trpc.chat.learnedRules.query().then(setRules);
	// biome-ignore lint/correctness/useExhaustiveDependencies: refreshKey is a reload trigger; `load` changes every render
	useEffect(() => {
		load();
	}, [refreshKey]);

	async function remove(id: number) {
		await trpc.chat.deleteRule.mutate(id);
		load();
	}

	if (rules.length === 0) return null;
	return (
		<div className="card p-4 text-sm">
			<h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">
				What the agent learned
			</h3>
			<ul className="space-y-1">
				{rules.map((rule) => (
					<li key={rule.id} className={`flex justify-between ${rule.retired ? "opacity-40" : ""}`}>
						<span>
							"{rule.phrase}" means {rule.value}
							<span className="ml-2 text-xs text-muted">
								trust {Math.round(rule.trust * 100)}%, used {rule.timesApplied}
								{rule.retired && ", retired"}
							</span>
						</span>
						<button type="button" onClick={() => remove(rule.id)} className="text-xs text-red-600">
							delete
						</button>
					</li>
				))}
			</ul>
		</div>
	);
}
