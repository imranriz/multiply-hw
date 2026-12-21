"use client";
import Link from "next/link";
import { useState } from "react";
import type { TransactionFilters } from "@multiply/shared";
import { ChatPanel } from "@/components/ChatPanel";
import { DailyRevenueChart } from "@/components/DailyRevenueChart";
import { LearnedRulesPanel } from "@/components/LearnedRulesPanel";
import { RevenueByRegionChart } from "@/components/RevenueByRegionChart";
import { StatTiles } from "@/components/StatTiles";
import { TransactionsTable } from "@/components/TransactionsTable";
import { useAnalytics } from "@/hooks/useAnalytics";
import { useChat } from "@/hooks/useChat";
import { useTransactions } from "@/hooks/useTransactions";

export default function DashboardPage() {
  const [filter, setFilter] = useState<TransactionFilters>({});
  const chat = useChat(setFilter);
  const snapshot = useAnalytics();
  const transactions = useTransactions(filter);
  const isFiltered = Object.keys(filter).length > 0;

  return (
    <>
      <nav className="border-b border-line bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3">
          <span className="text-lg font-semibold">✱ Multiply</span>
          <Link href="/transactions/new" className="btn-primary">New transaction</Link>
        </div>
      </nav>

      <main className="mx-auto max-w-7xl space-y-6 p-6">
        <header>
          <h1 className="font-display text-5xl leading-tight">
            <span className="bg-accent px-2">Sales dashboard</span>
          </h1>
          <p className="mt-2 text-muted">Live revenue, updated as deals land. Ask the agent to filter.</p>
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
          <p className="text-muted">Connecting to live data...</p>
        )}

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-2 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl">Transactions</h2>
              {isFiltered && (
                <button onClick={() => setFilter({})} className="btn-secondary">Clear filter</button>
              )}
            </div>
            <TransactionsTable transactions={transactions} />
          </div>
          <div className="space-y-4">
            <h2 className="font-display text-2xl">Ask the agent</h2>
            <ChatPanel messages={chat.messages} pending={chat.pending}
              onSend={chat.send} onChoose={chat.choose} />
            <LearnedRulesPanel refreshKey={chat.messages.length} />
          </div>
        </div>
      </main>
    </>
  );
}
