"use client";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { RegionRevenue } from "@multiply/shared";
import { formatMoney } from "@/lib/format";

const AXIS = { fontSize: 12, fill: "#6b7280" };

export function RevenueByRegionChart({ regions }: { regions: RegionRevenue[] }) {
  const data = regions.map((r) => ({
    region: r.region, revenue: r.revenueUsdMinor / 100,
    average: formatMoney(r.averageDealUsdMinor), deals: r.dealCount,
  }));
  return (
    <div className="card h-72 p-5">
      <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
        Revenue by region
      </h3>
      <ResponsiveContainer width="100%" height="88%">
        <BarChart data={data}>
          <CartesianGrid vertical={false} stroke="#e5e7eb" />
          <XAxis dataKey="region" tick={AXIS} axisLine={false} tickLine={false} />
          <YAxis tick={AXIS} axisLine={false} tickLine={false}
            tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`} />
          <Tooltip cursor={{ fill: "#f8fafc" }} formatter={(value, _name, item) => [
            `$${Number(value).toLocaleString()} (avg ${item.payload?.average})`, "Revenue"]} />
          <Bar dataKey="revenue" fill="#1a1d23" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
