/**
 * Shows how the agent read the question, before the results: the reading,
 * a colour for the action (green run, amber flag, red ask) and the confidence
 * of the weakest filter.
 */
import type { Interpretation } from "@multiply/shared";

const STYLES = {
	run: "bg-green-50 text-green-800 border-green-200",
	flag: "bg-amber-50 text-amber-800 border-amber-200",
	ask: "bg-red-50 text-red-800 border-red-200",
} as const;

export function InterpretationChip({ interpretation }: { interpretation: Interpretation }) {
	return (
		<div className={`mb-1.5 rounded-md border px-2 py-1 text-xs ${STYLES[interpretation.action]}`}>
			{interpretation.summary}
			<span className="ml-2 font-semibold">{Math.round(interpretation.confidence * 100)}%</span>
		</div>
	);
}
