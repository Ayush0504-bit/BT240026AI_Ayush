"use client"

import { PieChart as PieIcon } from "lucide-react"
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { MacroAverages } from "@/types"

export interface MacroSplitCardProps {
  averages: MacroAverages
}

const MACRO_COLORS = {
  Protein: "#16a34a",
  Carbs: "#10b981",
  Fat: "#f59e0b",
} as const

/**
 * Recharts donut chart displaying average daily Protein, Carbs, and Fat intake.
 */
export function MacroSplitCard({ averages }: MacroSplitCardProps) {
  const totalGrams = averages.protein + averages.carbs + averages.fat

  const slices = [
    { name: "Protein", value: averages.protein, color: MACRO_COLORS.Protein },
    { name: "Carbs", value: averages.carbs, color: MACRO_COLORS.Carbs },
    { name: "Fat", value: averages.fat, color: MACRO_COLORS.Fat },
  ]

  return (
    <Card className="rounded-2xl shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg font-bold">
          <PieIcon
            className="size-5 text-green-600 dark:text-green-400"
            aria-hidden="true"
          />
          <span>Average Macro Split</span>
        </CardTitle>
        <CardDescription>
          Daily gram distribution across protein, carbs, and fat.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {totalGrams === 0 ? (
          <div className="flex h-60 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30 px-4 text-center">
            <PieIcon
              className="mb-2 size-8 text-muted-foreground"
              aria-hidden="true"
            />
            <p className="text-sm font-semibold text-foreground">
              Not enough macro data yet
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Your average protein, carbs, and fat split will appear after
              logging meals.
            </p>
          </div>
        ) : (
          <div className="grid items-center gap-4 sm:grid-cols-2">
            <div
              role="img"
              aria-label={`Macro split donut chart: ${averages.protein}g protein, ${averages.carbs}g carbs, ${averages.fat}g fat`}
              className="h-52 w-full"
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={slices}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={78}
                    paddingAngle={3}
                  >
                    {slices.map((slice) => (
                      <Cell key={slice.name} fill={slice.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--popover)",
                      borderColor: "var(--border)",
                      borderRadius: "0.75rem",
                      color: "var(--popover-foreground)",
                      fontSize: "12px",
                    }}
                    formatter={(value, name) => [`${value}g`, String(name)]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-3">
              {slices.map((slice) => {
                const pct = Math.round((slice.value / totalGrams) * 100)
                return (
                  <div
                    key={slice.name}
                    className="flex items-center justify-between rounded-xl bg-muted/50 px-3.5 py-2.5 text-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="size-3 rounded-full"
                        style={{ backgroundColor: slice.color }}
                        aria-hidden="true"
                      />
                      <span className="font-medium text-foreground">
                        {slice.name}
                      </span>
                    </div>
                    <span className="font-semibold text-foreground">
                      {slice.value}g{" "}
                      <span className="text-xs font-normal text-muted-foreground">
                        ({pct}%)
                      </span>
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
