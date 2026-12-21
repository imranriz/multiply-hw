import type { AgentAction, ResolvedFilter } from "@multiply/shared";
import { CONFIDENCE_THRESHOLDS as T } from "../config";

const FIELD_LABELS = {
  salesRep: "Sales Rep", region: "Region", customerName: "Customer", currency: "Currency",
} as const;

function isAmbiguous(filter: ResolvedFilter): boolean {
  const [top, second] = filter.candidates;
  return !!top && !!second && top.score - second.score < T.ambiguityMargin;
}

export function scoreFilter(filter: ResolvedFilter): number {
  if (!filter.value) return 0;
  if (isAmbiguous(filter)) return T.ambiguousScore;
  return filter.score;
}

export function decideAction(filters: ResolvedFilter[]): AgentAction {
  if (filters.length === 0) return "run";     // e.g. "show all deals"
  const weakest = Math.min(...filters.map(scoreFilter));
  if (weakest >= T.run) return "run";
  if (weakest >= T.flag) return "flag";
  return "ask";
}

export function explainConfidence(filters: ResolvedFilter[]): string {
  if (filters.length === 0) return "Reading as: all transactions";
  const parts = filters.map((f) => {
    const label = FIELD_LABELS[f.field];
    if (!f.value) return `${label}: no match for "${f.mentionText}"`;
    if (isAmbiguous(f)) {
      return `"${f.mentionText}" could be ${f.candidates.map((c) => c.value).join(" or ")}`;
    }
    const note = f.matchType === "exact" ? "" : ` (from "${f.mentionText}")`;
    return `${label} = ${f.value}${note}`;
  });
  return `Reading as: ${parts.join(", ")}`;
}
