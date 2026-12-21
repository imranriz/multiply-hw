import type { Transaction } from "@multiply/shared";
import { TransactionRow } from "./TransactionRow";

const COLUMNS = ["Date", "Customer", "Amount", "Region", "Sales Rep"];

export function TransactionsTable({ transactions }: { transactions: Transaction[] }) {
  return (
    <div className="overflow-hidden rounded-lg border bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-gray-500">
          <tr>{COLUMNS.map((c) => (
            <th key={c} className={`px-3 py-2 ${c === "Amount" ? "text-right" : ""}`}>{c}</th>
          ))}</tr>
        </thead>
        <tbody>
          {transactions.map((t) => <TransactionRow key={t.id} transaction={t} />)}
        </tbody>
      </table>
      {transactions.length === 0 && (
        <p className="p-6 text-center text-gray-400">No transactions match</p>
      )}
    </div>
  );
}