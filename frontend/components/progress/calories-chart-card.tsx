"use client"

import Link from "next/link"
import { Flame } from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { DailyCaloriePoint } from "@/types"

export interface CaloriesChartCardProps {
  data: DailyCaloriePoint[]
}

function formatShortDate(dateStr: string): string {
  const parts = dateStr.split("-")
  if (parts.length !== 3) return dateStr
  return `${parts[1]}/${parts[2]}`
}

/**
 * Recharts BarChart comparing daily consumed calories against target,
 * highlighting days above target in amber and within-target days in green.
 */
export function CaloriesChartCard({ data }: CaloriesChartCardProps) {
  const chartData = data.map((point) => ({
    ...point,
    label: formatShortDate(point.date),
  }))

  const targetKcal = data[0]?.targetKcal ?? 2000

  return (
    <Card className="rounded-2xl shadow-sm">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg font-bold">
              <Flame
                className="size-5 text-green-600 dark:text-green-400"
                aria-hidden="true"
              />
              <span>Daily Calories vs Target</span>
            </CardTitle>
            <CardDescription>
              Green bars are within target ({targetKcal.toLocaleString()} kcal);
              amber bars exceed target.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {data.length === 0 ? (
          <div className="flex h-60 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30 px-4 text-center">
            <Flame
              className="mb-2 size-8 text-muted-foreground"
              aria-hidden="true"
            />
            <p className="text-sm font-semibold text-foreground">
              No calorie history yet
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Log your meals to compare daily intake against your calorie goal.
            </p>
            <Link
              href="/log-meal"
              className="mt-3 inline-flex h-8 items-center rounded-xl bg-green-600 px-3.5 text-xs font-semibold text-white hover:bg-green-700"
            >
              Log a meal
            </Link>
          </div>
        ) : (
          <div
            role="img"
            aria-label="Bar chart of daily calories consumed versus daily calorie target"
            className="h-64 w-full text-muted-foreground"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="currentColor"
                  opacity={0.18}
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "currentColor", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fill: "currentColor", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--popover)",
                    borderColor: "var(--border)",
                    borderRadius: "0.75rem",
                    color: "var(--popover-foreground)",
                    fontSize: "12px",
                  }}
                  formatter={(value) => [`${value} kcal`, "Consumed"]}
                  labelFormatter={(label) => `Date: ${label}`}
                />
                <ReferenceLine
                  y={targetKcal}
                  stroke="#64748b"
                  strokeDasharray="4 4"
                  label={{
                    value: `Target ${targetKcal}`,
                    position: "insideTopRight",
                    fill: "currentColor",
                    fontSize: 11,
                  }}
                />
                <Bar dataKey="consumedKcal" radius={[6, 6, 0, 0]}>
                  {chartData.map((entry, idx) => (
                    <Cell
                      key={`${entry.date}-${idx}`}
                      fill={
                        entry.consumedKcal > entry.targetKcal
                          ? "#f59e0b"
                          : "#16a34a"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
