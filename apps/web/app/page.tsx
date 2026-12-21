"use client";
import Link from "next/link";
import { useState } from "react";
import type { TransactionFilters } from "@multiply/shared";
import { DailyRevenueChart } from "@/components/DailyRevenueChart";
import { RevenueByRegionChart } from "@/components/RevenueByRegionChart";
import { StatTiles } from "@/components/StatTiles";
import { TransactionsTable } from "@/components/TransactionsTable";
import { useAnalytics } from "@/hooks/useAnalytics";
import { useTransactions } from "@/hooks/useTransactions";


export default function DashboardPage() {
  const [filter] = useState<TransactionFilters>({}); // setFilter comes in Step 9
  const snapshot = useAnalytics();
  const transactions = useTransactions(filter);

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Sales dashboard</h1>
        <Link href="/transactions/new"
          className="rounded-md bg-indigo-600 px-4 py-2 text-white">New transaction</Link>
      </header>

      {snapshot ? (
        <>
          <StatTiles snapshot={snapshot} />
          <div className="grid gap-4 md:grid-cols-2">
            <RevenueByRegionChart regions={snapshot.revenueByRegion} />
            <DailyRevenueChart days={snapshot.dailyRevenue} />
          </div>
        </>
      ) : (
        <p className="text-gray-400">Connecting to live data...</p>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2"><TransactionsTable transactions={transactions} /></div>
        <div className="rounded-lg border bg-white p-4 text-gray-400">Chat (Step 9)</div>
      </div>
    </main>
  );
}
