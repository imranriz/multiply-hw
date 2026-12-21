import Link from "next/link";
import { NewTransactionForm } from "@/components/NewTransactionForm";

export default function NewTransactionPage() {
  return (
    <main className="mx-auto max-w-md space-y-6 p-6">
      <Link href="/" className="text-sm text-muted hover:text-ink">← Back to dashboard</Link>
      <h1 className="font-display text-4xl">
        <span className="bg-accent px-2">New transaction</span>
      </h1>
      <NewTransactionForm />
    </main>
  );
}
