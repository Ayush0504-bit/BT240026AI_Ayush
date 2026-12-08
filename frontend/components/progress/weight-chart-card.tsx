"use client"

import { Minus, Plus, Scale, TrendingDown, TrendingUp } from "lucide-react"
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { cn } from "cn"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { WeightEntry } from "@/types"

export interface WeightChartCardProps {
  entries: WeightEntry[]
  currentWeightKg: number
  goalWeightKg: number | null
  weightChangeKg: number
  onOpenAddWeight: () => void
}

function formatShortDate(dateStr: string): string {
  const parts = dateStr.split("-")
  if (parts.length !== 3) return dateStr
  return `${parts[1]}/${parts[2]}`
}

/**
 * Weight trend card using a Recharts LineChart with goal reference line,
 * total change badge, trend arrow, and "Add weight" trigger.
 */
export function WeightChartCard({
  entries,
  currentWeightKg,
  goalWeightKg,
  weightChangeKg,
  onOpenAddWeight,
}: WeightChartCardProps) {
  const chartData = entries.map((e) => ({
    ...e,
    label: formatShortDate(e.date),
  }))

  const values = entries.map((e) => e.weightKg)
  const bounds =
    goalWeightKg !== null ? [...values, goalWeightKg] : [...values, currentWeightKg]
  const minVal = bounds.length > 0 ? Math.min(...bounds) : 60
  const maxVal = bounds.length > 0 ? Math.max(...bounds) : 85

  const TrendIcon =
    weightChangeKg < 0
      ? TrendingDown
      : weightChangeKg > 0
        ? TrendingUp
        : Minus

  const formattedChange =
    weightChangeKg > 0 ? `+${weightChangeKg} kg` : `${weightChangeKg} kg`

  return (
    <Card className="rounded-2xl shadow-sm">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <CardTitle className="flex items-center gap-2 text-lg font-bold">
              <Scale
                className="size-5 text-green-600 dark:text-green-400"
                aria-hidden="true"
              />
              <span>Weight Trend</span>
            </CardTitle>

            {entries.length > 0 && (
              <Badge
                variant="secondary"
                className={cn(
                  "gap-1 rounded-full",
                  weightChangeKg <= 0
                    ? "bg-emerald-500/15 text-green-700 dark:text-green-300"
                    : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                )}
              >
                <TrendIcon className="size-3.5" aria-hidden="true" />
                <span>{formattedChange}</span>
              </Badge>
            )}
          </div>

          <CardDescription>
            {entries.length > 0
              ? goalWeightKg !== null
                ? `Current: ${currentWeightKg} kg • Goal: ${goalWeightKg} kg`
                : `Current: ${currentWeightKg} kg`
              : "Log check-ins to track your body weight trend over time."}
          </CardDescription>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={onOpenAddWeight}
          className="w-fit rounded-xl bg-green-600 text-white hover:bg-green-700"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>Add weight</span>
        </Button>
      </CardHeader>

      <CardContent>
        {entries.length === 0 ? (
          <div className="flex h-60 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30 px-4 text-center">
            <Scale
              className="mb-2 size-8 text-muted-foreground"
              aria-hidden="true"
            />
            <p className="text-sm font-semibold text-foreground">
              No weight check-ins in this range
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Add your first weight entry to start plotting your trend line.
            </p>
          </div>
        ) : (
          <div
            role="img"
            aria-label={`Weight trend line chart from ${entries[0].weightKg} kg to ${currentWeightKg} kg`}
            className="h-64 w-full text-muted-foreground"
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="currentColor"
                  opacity={0.18}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "currentColor", fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  domain={[Math.floor(minVal - 1), Math.ceil(maxVal + 1)]}
                  tick={{ fill: "currentColor", fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                  unit="kg"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--popover)",
                    borderColor: "var(--border)",
                    borderRadius: "0.75rem",
                    color: "var(--popover-foreground)",
                    fontSize: "12px",
                  }}
                  formatter={(value) => [`${value} kg`, "Weight"]}
                  labelFormatter={(label) => `Date: ${label}`}
                />
                {goalWeightKg !== null && (
                  <ReferenceLine
                    y={goalWeightKg}
                    stroke="#10b981"
                    strokeDasharray="5 5"
                    label={{
                      value: `Goal ${goalWeightKg}kg`,
                      position: "insideTopRight",
                      fill: "#10b981",
                      fontSize: 11,
                    }}
                  />
                )}
                <Line
                  type="monotone"
                  dataKey="weightKg"
                  stroke="#16a34a"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: "#16a34a" }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
