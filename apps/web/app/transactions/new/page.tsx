import Link from "next/link";
import { NewTransactionForm } from "@/components/NewTransactionForm";

export default function NewTransactionPage() {
  return (
    <main className="mx-auto max-w-md space-y-4 p-6">
      <Link href="/" className="text-sm text-indigo-600">Back to dashboard</Link>
      <h1 className="text-2xl font-semibold">New transaction</h1>
      <NewTransactionForm />
    </main>
  );
}