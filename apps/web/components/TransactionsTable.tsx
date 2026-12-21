import type { Transaction } from "@multiply/shared";
import { TransactionRow } from "./TransactionRow";

const COLUMNS = ["Date", "Customer", "Amount", "Region", "Sales Rep"];

export function TransactionsTable({ transactions }: { transactions: Transaction[] }) {
	return (
		<div className="card max-h-[40rem] overflow-auto">
			<table className="w-full text-sm">
				<thead className="sticky top-0 bg-surface text-left">
					<tr>
						{COLUMNS.map((c) => (
							<th
								key={c}
								className={`px-4 py-3 text-xs font-medium uppercase tracking-wider text-muted
              ${c === "Amount" ? "text-right" : ""}`}
							>
								{c}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{transactions.map((t) => (
						<TransactionRow key={t.id} transaction={t} />
					))}
				</tbody>
			</table>
			{transactions.length === 0 && (
				<p className="p-8 text-center text-muted">No transactions match</p>
			)}
		</div>
	);
}
