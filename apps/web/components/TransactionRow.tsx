import type { Transaction } from "@multiply/shared";
import { formatDate, formatMoney } from "@/lib/format";

export function TransactionRow({ transaction }: { transaction: Transaction }) {
  return (
    <tr className="border-t border-line hover:bg-surface">
      <td className="px-4 py-2.5 text-muted">{formatDate(transaction.createdAt)}</td>
      <td className="px-4 py-2.5 font-medium">{transaction.customerName}</td>
      <td className="px-4 py-2.5 text-right tabular-nums">{formatMoney(transaction.amountMinor)}</td>
      <td className="px-4 py-2.5">{transaction.region}</td>
      <td className="px-4 py-2.5">{transaction.salesRep}</td>
    </tr>
  );
}
