import type { ClarificationOption } from "@multiply/shared";

export function ClarificationButtons({ options, onChoose }: {
  options: ClarificationOption[]; onChoose: (option: ClarificationOption) => void;
}) {
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {options.map((option) => (
        <button key={`${option.field}:${option.value}`} onClick={() => onChoose(option)}
          className="rounded-full border border-indigo-300 px-3 py-1 text-xs text-indigo-700 hover:bg-indigo-50">
          {option.label}
        </button>
      ))}
    </div>
  );
}