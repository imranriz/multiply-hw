"use client";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DailyRevenue } from "@multiply/shared";

export function DailyRevenueChart({ days }: { days: DailyRevenue[] }) {
  const data = days.map((d) => ({ date: d.date.slice(5), revenue: d.revenueUsdMinor / 100 }));
  return (
    <div className="h-64 rounded-lg border bg-white p-4">
      <h3 className="mb-2 text-sm text-gray-500">Daily revenue, last 30 days</h3>
      <ResponsiveContainer width="100%" height="90%">
        <AreaChart data={data}>
          <XAxis dataKey="date" />
          <YAxis tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`} />
          <Tooltip formatter={(value) => [`$${Number(value).toLocaleString()}`, "Revenue"]} />
          <Area dataKey="revenue" stroke="#4f46e5" fill="#c7d2fe" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}