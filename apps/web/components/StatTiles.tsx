import type { AnalyticsSnapshot } from "@multiply/shared";
import { formatMoney } from "@/lib/format";
import { StatTile } from "./StatTile";

export function StatTiles({ snapshot }: { snapshot: AnalyticsSnapshot }) {
	const topRep = snapshot.topReps[0];
	return (
		<div className="grid grid-cols-2 gap-4 md:grid-cols-4">
			<StatTile
				label="Total revenue"
				value={formatMoney(snapshot.totalRevenueUsdMinor)}
				hint="USD"
			/>
			<StatTile label="Deals" value={snapshot.transactionCount.toLocaleString()} />
			<StatTile label="Average deal" value={formatMoney(snapshot.averageDealUsdMinor)} />
			<StatTile
				label="Top rep"
				value={topRep?.salesRep ?? "None"}
				hint={topRep ? formatMoney(topRep.revenueUsdMinor) : undefined}
			/>
		</div>
	);
}
