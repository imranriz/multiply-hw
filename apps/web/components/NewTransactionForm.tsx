"use client";
import { useState } from "react";
import { NewTransactionSchema, Region } from "@multiply/shared";
import { trpc } from "@/lib/trpc";

const input = "w-full rounded-md border px-3 py-2";

export function NewTransactionForm() {
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = NewTransactionSchema.safeParse({
      customerName: form.get("customerName"), salesRep: form.get("salesRep"),
      amount: Number(form.get("amount")), currency: form.get("currency"),
      region: form.get("region"),
    });
    if (!parsed.success) {
      setMessage(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", "));
      return;
    }
    await trpc.transactions.create.mutate(parsed.data);
    event.currentTarget?.reset();
    setMessage("Saved");
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <input name="customerName" placeholder="Customer name" className={input} />
      <input name="amount" type="number" step="0.01" placeholder="Amount" className={input} />
      <select name="currency" className={input}><option>USD</option></select>
      <select name="region" className={input}>
        {Region.options.map((r) => <option key={r}>{r}</option>)}
      </select>
      <input name="salesRep" placeholder="Sales representative" className={input} />
      <button className="rounded-md bg-indigo-600 px-4 py-2 text-white">Create</button>
      {message && <p className="text-sm text-gray-600">{message}</p>}
    </form>
  );
}