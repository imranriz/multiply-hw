import type { ClarificationOption } from "@multiply/shared";

export function ClarificationButtons({
	options,
	onChoose,
}: {
	options: ClarificationOption[];
	onChoose: (option: ClarificationOption) => void;
}) {
	return (
		<div className="mt-2 flex flex-wrap gap-2">
			{options.map((option) => (
				<button
					type="button"
					key={`${option.field}:${option.value}`}
					onClick={() => onChoose(option)}
					className="rounded-[10px] border border-ink bg-white px-3 py-1 text-xs font-medium text-ink hover:bg-ink hover:text-white"
				>
					{option.label}
				</button>
			))}
		</div>
	);
}
