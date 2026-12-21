"use client";
import { useState } from "react";
import { NewTransactionSchema, Region } from "@multiply/shared";
import { trpc } from "@/lib/trpc";

const input = "w-full rounded-[10px] border border-line px-3 py-2 text-sm outline-none focus:border-ink";
const label = "mb-1 block text-xs font-medium uppercase tracking-wider text-muted";

export function NewTransactionForm() {
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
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
    formElement.reset();
    setMessage("Saved. Open dashboards update live.");
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-4 p-6">
      <div><label className={label}>Customer name</label>
        <input name="customerName" className={input} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className={label}>Amount</label>
          <input name="amount" type="number" step="0.01" className={input} /></div>
        <div><label className={label}>Currency</label>
          <select name="currency" className={input}><option>USD</option></select></div>
      </div>
      <div><label className={label}>Region</label>
        <select name="region" className={input}>
          {Region.options.map((r) => <option key={r}>{r}</option>)}
        </select></div>
      <div><label className={label}>Sales representative</label>
        <input name="salesRep" className={input} /></div>
      <button className="btn-primary w-full">Create transaction</button>
      {message && <p className="text-sm text-muted">{message}</p>}
    </form>
  );
}
