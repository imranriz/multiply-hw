"use client";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { RegionRevenue } from "@multiply/shared";
import { formatMoney } from "@/lib/format";

export function RevenueByRegionChart({ regions }: { regions: RegionRevenue[] }) {
  const data = regions.map((r) => ({
    region: r.region, revenue: r.revenueUsdMinor / 100,
    average: formatMoney(r.averageDealUsdMinor), deals: r.dealCount,
  }));
  return (
    <div className="h-64 rounded-lg border bg-white p-4">
      <h3 className="mb-2 text-sm text-gray-500">Revenue by region</h3>
      <ResponsiveContainer width="100%" height="90%">
        <BarChart data={data}>
          <XAxis dataKey="region" />
          <YAxis tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`} />
          <Tooltip formatter={(value, _name, item) => [
            `$${Number(value).toLocaleString()} (avg ${item.payload?.average})`, "Revenue"]} />
          <Bar dataKey="revenue" fill="#4f46e5" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
