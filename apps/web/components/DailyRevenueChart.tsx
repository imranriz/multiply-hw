"use client";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DailyRevenue } from "@multiply/shared";

const AXIS = { fontSize: 12, fill: "#6b7280" };

export function DailyRevenueChart({ days }: { days: DailyRevenue[] }) {
  const data = days.map((d) => ({ date: d.date.slice(5), revenue: d.revenueUsdMinor / 100 }));
  return (
    <div className="card h-72 p-5">
      <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
        Daily revenue, last 30 days
      </h3>
      <ResponsiveContainer width="100%" height="88%">
        <AreaChart data={data}>
          <CartesianGrid vertical={false} stroke="#e5e7eb" />
          <XAxis dataKey="date" tick={AXIS} axisLine={false} tickLine={false} />
          <YAxis tick={AXIS} axisLine={false} tickLine={false}
            tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`} />
          <Tooltip formatter={(value) => [`$${Number(value).toLocaleString()}`, "Revenue"]} />
          <Area dataKey="revenue" stroke="#0e7490" strokeWidth={2} fill="#c9f2f6" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
