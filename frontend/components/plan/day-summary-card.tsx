"use client"

import { CheckCircle2, AlertTriangle } from "lucide-react"
import { cn } from "cn"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { isDayWithinTarget } from "@/lib/plan-utils"
import type { PlanDay } from "@/types"

export interface DaySummaryCardProps {
  day: PlanDay
  dailyTargetKcal: number
}

const SMALL_RADIUS = 30
const SMALL_CIRCUMFERENCE = 2 * Math.PI * SMALL_RADIUS

/**
 * Compact day summary showing a small calorie ring, total kcal vs target,
 * day macros, and a "Within target" validation badge (+/- 10%).
 */
export function DaySummaryCard({ day, dailyTargetKcal }: DaySummaryCardProps) {
  const withinTarget = isDayWithinTarget(day.totalKcal, dailyTargetKcal)
  const ratio = Math.min(
    1,
    Math.max(0, day.totalKcal / Math.max(1, dailyTargetKcal))
  )
  const dashOffset = SMALL_CIRCUMFERENCE * (1 - ratio)

  const macroTotals = day.meals.reduce(
    (acc, m) => ({
      protein: acc.protein + m.protein,
      carbs: acc.carbs + m.carbs,
      fat: acc.fat + m.fat,
    }),
    { protein: 0, carbs: 0, fat: 0 }
  )

  return (
    <Card className="rounded-2xl shadow-sm">
      <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-center gap-4">
          <div className="relative flex size-20 shrink-0 items-center justify-center">
            <svg
              viewBox="0 0 76 76"
              className="size-full -rotate-90"
              role="img"
              aria-label={`${day.dayName} plan calories: ${day.totalKcal} of ${dailyTargetKcal} kcal`}
            >
              <circle
                cx="38"
                cy="38"
                r={SMALL_RADIUS}
                fill="none"
                strokeWidth="7"
                className="stroke-muted"
              />
              <circle
                cx="38"
                cy="38"
                r={SMALL_RADIUS}
                fill="none"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={SMALL_CIRCUMFERENCE}
                strokeDashoffset={dashOffset}
                className={cn(
                  withinTarget
                    ? "stroke-green-600 dark:stroke-green-500"
                    : "stroke-amber-500"
                )}
              />
            </svg>
            <span className="absolute text-xs font-bold text-foreground">
              {Math.round((day.totalKcal / Math.max(1, dailyTargetKcal)) * 100)}%
            </span>
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-foreground">
                {day.dayName} Plan
              </h2>
              <Badge
                variant="secondary"
                className={cn(
                  "gap-1 rounded-full",
                  withinTarget
                    ? "bg-emerald-500/15 text-green-700 dark:text-green-300"
                    : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                )}
              >
                {withinTarget ? (
                  <CheckCircle2 className="size-3" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="size-3" aria-hidden="true" />
                )}
                <span>{withinTarget ? "Within target" : "Outside target"}</span>
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              <strong className="text-foreground">
                {day.totalKcal.toLocaleString()}
              </strong>{" "}
              / {dailyTargetKcal.toLocaleString()} kcal target
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <div className="rounded-xl bg-muted/50 px-3 py-2 text-center">
            <p className="text-[11px] text-muted-foreground">Protein</p>
            <p className="text-sm font-bold text-foreground">
              {macroTotals.protein}g
            </p>
          </div>
          <div className="rounded-xl bg-muted/50 px-3 py-2 text-center">
            <p className="text-[11px] text-muted-foreground">Carbs</p>
            <p className="text-sm font-bold text-foreground">
              {macroTotals.carbs}g
            </p>
          </div>
          <div className="rounded-xl bg-muted/50 px-3 py-2 text-center">
            <p className="text-[11px] text-muted-foreground">Fat</p>
            <p className="text-sm font-bold text-foreground">
              {macroTotals.fat}g
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
