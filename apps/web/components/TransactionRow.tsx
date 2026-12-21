import type { Transaction } from "@multiply/shared";
import { formatDate, formatMoney } from "@/lib/format";

export function TransactionRow({ transaction }: { transaction: Transaction }) {
  return (
    <tr className="border-t">
      <td className="px-3 py-2">{formatDate(transaction.createdAt)}</td>
      <td className="px-3 py-2">{transaction.customerName}</td>
      <td className="px-3 py-2 text-right tabular-nums">{formatMoney(transaction.amountMinor)}</td>
      <td className="px-3 py-2">{transaction.region}</td>
      <td className="px-3 py-2">{transaction.salesRep}</td>
    </tr>
  );
}
